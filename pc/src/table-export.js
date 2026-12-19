/* PocketCards Table Exporter — XLSX & ODS (Pure JS, Zero Dependencies, MIT) */
(function (global) {
  'use strict';

  var crcTable = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) {
      c = crcTable[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipStore(entries) {
    var enc = new TextEncoder();
    var parts = [];
    var central = [];
    var off = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var nb = enc.encode(e.name);
      var db = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
      var crc = crc32(db);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, db.length, true);
      lh.setUint32(22, db.length, true);
      lh.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(lh.buffer), nb, db);

      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, db.length, true);
      ch.setUint32(24, db.length, true);
      ch.setUint16(28, nb.length, true);
      ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nb);
      off += 30 + nb.length + db.length;
    }
    var cdSize = central.reduce(function (s, a) { return s + a.length; }, 0);
    var eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(8, entries.length, true);
    eocd.setUint16(10, entries.length, true);
    eocd.setUint32(12, cdSize, true);
    eocd.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(eocd.buffer)]), { type: 'application/zip' });
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function extractCellText(cell) {
    var clone = cell.cloneNode(true);
    var brs = clone.querySelectorAll('br');
    for (var i = 0; i < brs.length; i++) {
      brs[i].replaceWith('\n');
    }
    var blocks = clone.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, blockquote, pre');
    for (var j = 0; j < blocks.length; j++) {
      if (j < blocks.length - 1 || blocks[j].nextSibling) {
        blocks[j].append('\n');
      }
    }
    return String(clone.textContent || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00A0/g, ' ')
      .replace(/^\n+|\n+$/g, '');
  }

  function parseTableToMatrix(tableEl) {
    var trs = Array.from(tableEl.rows || tableEl.querySelectorAll('tr'));
    var matrix = [];
    var occupied = [];
    var maxCols = 0;

    for (var r = 0; r < trs.length; r++) {
      if (!matrix[r]) matrix[r] = [];
      if (!occupied[r]) occupied[r] = [];
      var cells = trs[r].cells ? Array.from(trs[r].cells) : Array.from(trs[r].querySelectorAll(':scope > th, :scope > td'));
      var c = 0;
      for (var k = 0; k < cells.length; k++) {
        while (occupied[r][c]) c++;
        var cell = cells[k];
        var colspan = Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
        var rowspan = Math.max(1, parseInt(cell.getAttribute('rowspan') || '1', 10) || 1);
        var text = extractCellText(cell);
        var isHeader = cell.tagName === 'TH' || !!cell.closest('thead');
        matrix[r][c] = { text: text, colspan: colspan, rowspan: rowspan, isHeader: isHeader };

        for (var dr = 0; dr < rowspan; dr++) {
          if (!matrix[r + dr]) matrix[r + dr] = [];
          if (!occupied[r + dr]) occupied[r + dr] = [];
          for (var dc = 0; dc < colspan; dc++) {
            occupied[r + dr][c + dc] = true;
            if (dr > 0 || dc > 0) {
              matrix[r + dr][c + dc] = { covered: true };
            }
          }
        }
        c += colspan;
        if (c > maxCols) maxCols = c;
      }
      if (occupied[r].length > maxCols) maxCols = occupied[r].length;
    }

    for (var rr = 0; rr < matrix.length; rr++) {
      for (var cc = 0; cc < maxCols; cc++) {
        if (!matrix[rr][cc]) matrix[rr][cc] = { text: '', colspan: 1, rowspan: 1, isHeader: false };
      }
    }
    return { rows: matrix.length, cols: maxCols, matrix: matrix };
  }

  function extractTablesFromHtml(html) {
    var doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    var tbls = Array.from(doc.querySelectorAll('table'));
    return tbls.map(function (t, idx) {
      var parsed = parseTableToMatrix(t);
      return { index: idx, rows: parsed.rows, cols: parsed.cols, matrix: parsed.matrix };
    });
  }

  function getActiveTableIndex(tip, host) {
    try {
      var ed = host && host.querySelector('#dt-ed');
      if (!ed) return 0;
      var tables = Array.from(ed.querySelectorAll('table'));
      if (!tables.length) return 0;
      var node = null;
      if (tip && tip.editor && tip.editor.view) {
        var pos = tip.editor.state.selection.from;
        var dom = tip.editor.view.domAtPos(pos);
        node = dom && dom.node;
      }
      if (!node) {
        var sel = window.getSelection();
        node = sel && sel.anchorNode;
      }
      if (node && node.nodeType === 3) node = node.parentElement;
      var curTbl = node && node.closest ? node.closest('table') : null;
      var idx = curTbl ? tables.indexOf(curTbl) : -1;
      return idx >= 0 ? idx : 0;
    } catch (_) {
      return 0;
    }
  }

  function colToA1(c) {
    var s = '';
    var n = c + 1;
    while (n > 0) {
      var rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function sanitizeSheetName(name, usedSet, idx) {
    var clean = String(name || '')
      .replace(/[\\\/\?\*\[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 31) || ('Table ' + (idx + 1));
    var candidate = clean;
    var n = 2;
    while (usedSet.has(candidate)) {
      var suffix = ' ' + n;
      candidate = clean.slice(0, 31 - suffix.length) + suffix;
      n++;
    }
    usedSet.add(candidate);
    return candidate;
  }

  function sanitizeFilename(title) {
    return String(title || 'note')
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'note';
  }

  function yieldFrame() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function safeSpreadsheetCell(v) {
    var s = String(v == null ? '' : v);
    return /^[=+\-@\t\r\n]/.test(s) ? ("'" + s) : s;
  }

  async function buildXlsxBlob(tables) {
    var usedNames = new Set();
    var sheetEntries = [];
    var sheetMeta = [];

    for (var idx = 0; idx < tables.length; idx++) {
      var tbl = tables[idx];
      var sName = sanitizeSheetName(tbl.name || ('Table ' + (idx + 1)), usedNames, idx);
      var rowsXml = [];
      var merges = [];

      for (var r = 0; r < tbl.matrix.length; r++) {
        if (r > 0 && r % 500 === 0) await yieldFrame();
        var row = tbl.matrix[r];
        var cellsXml = [];
        for (var c = 0; c < row.length; c++) {
          var cell = row[c];
          if (cell.covered) continue;
          var ref = colToA1(c) + (r + 1);
          if (cell.colspan > 1 || cell.rowspan > 1) {
            var endRef = colToA1(c + cell.colspan - 1) + (r + cell.rowspan);
            merges.push('<mergeCell ref="' + ref + ':' + endRef + '"/>');
          }
          cellsXml.push('<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(safeSpreadsheetCell(cell.text)) + '</t></is></c>');
        }
        rowsXml.push('<row r="' + (r + 1) + '">' + cellsXml.join('') + '</row>');
      }

      var mergeXml = merges.length ? ('<mergeCells count="' + merges.length + '">' + merges.join('') + '</mergeCells>') : '';
      var sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<sheetData>' + rowsXml.join('') + '</sheetData>' +
        mergeXml +
        '</worksheet>';

      var filePath = 'xl/worksheets/sheet' + (idx + 1) + '.xml';
      sheetEntries.push({ name: filePath, data: sheetXml });
      sheetMeta.push({ id: idx + 1, name: sName, target: 'worksheets/sheet' + (idx + 1) + '.xml' });
    }

    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheetMeta.map(function (m) {
        return '<Override PartName="/xl/' + m.target + '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') +
      '</Types>';

    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    var workbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets>' +
      sheetMeta.map(function (m) {
        return '<sheet name="' + xmlEsc(m.name) + '" sheetId="' + m.id + '" r:id="rId' + m.id + '"/>';
      }).join('') +
      '</sheets></workbook>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheetMeta.map(function (m) {
        return '<Relationship Id="rId' + m.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="' + m.target + '"/>';
      }).join('') +
      '</Relationships>';

    var entries = [
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rootRels },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: wbRels }
    ].concat(sheetEntries);

    var zipBlob = buildZipStore(entries);
    return new Blob([zipBlob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  async function buildOdsBlob(tables) {
    var usedNames = new Set();
    var tablesXml = [];

    for (var idx = 0; idx < tables.length; idx++) {
      var tbl = tables[idx];
      var sName = sanitizeSheetName(tbl.name || ('Table ' + (idx + 1)), usedNames, idx);
      var rowsXml = [];

      for (var r = 0; r < tbl.matrix.length; r++) {
        if (r > 0 && r % 500 === 0) await yieldFrame();
        var row = tbl.matrix[r];
        var cellsXml = [];
        for (var c = 0; c < row.length; c++) {
          var cell = row[c];
          if (cell.covered) {
            cellsXml.push('<table:covered-table-cell/>');
            continue;
          }
          var spanAttrs = '';
          if (cell.colspan > 1) spanAttrs += ' table:number-columns-spanned="' + cell.colspan + '"';
          if (cell.rowspan > 1) spanAttrs += ' table:number-rows-spanned="' + cell.rowspan + '"';
          var lines = safeSpreadsheetCell(cell.text).split('\n');
          var ps = lines.map(function (ln) { return '<text:p>' + xmlEsc(ln) + '</text:p>'; }).join('');
          cellsXml.push('<table:table-cell office:value-type="string"' + spanAttrs + '>' + ps + '</table:table-cell>');
        }
        rowsXml.push('<table:table-row>' + cellsXml.join('') + '</table:table-row>');
      }

      tablesXml.push('<table:table table:name="' + xmlEsc(sName) + '">' + rowsXml.join('') + '</table:table>');
    }

    var contentXml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" ' +
      'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" ' +
      'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">' +
      '<office:body><office:spreadsheet>' + tablesXml.join('') + '</office:spreadsheet></office:body>' +
      '</office:document-content>';

    var stylesXml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.2"/>';

    var manifestXml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">' +
      '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/>' +
      '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>' +
      '<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>' +
      '</manifest:manifest>';

    var entries = [
      { name: 'mimetype', data: 'application/vnd.oasis.opendocument.spreadsheet' },
      { name: 'META-INF/manifest.xml', data: manifestXml },
      { name: 'content.xml', data: contentXml },
      { name: 'styles.xml', data: stylesXml }
    ];

    var zipBlob = buildZipStore(entries);
    return new Blob([zipBlob], { type: 'application/vnd.oasis.opendocument.spreadsheet' });
  }

  async function downloadTableExport(tables, format, title, tableNum) {
    if (!tables || !tables.length) return null;
    var fmt = format === 'ods' ? 'ods' : 'xlsx';
    var slug = sanitizeFilename(title);
    var suffix = tables.length > 1 ? 'tables' : ('table-' + (tableNum || 1));
    var filename = 'pocketcards-' + slug + '-' + suffix + '.' + fmt;
    var blob = fmt === 'ods' ? await buildOdsBlob(tables) : await buildXlsxBlob(tables);
    var u = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = u;
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
    return { filename: filename, blob: blob };
  }

  global.PCTableExport = {
    crc32: crc32,
    buildZipStore: buildZipStore,
    xmlEsc: xmlEsc,
    extractTablesFromHtml: extractTablesFromHtml,
    getActiveTableIndex: getActiveTableIndex,
    sanitizeSheetName: sanitizeSheetName,
    sanitizeFilename: sanitizeFilename,
    buildXlsxBlob: buildXlsxBlob,
    buildOdsBlob: buildOdsBlob,
    downloadTableExport: downloadTableExport
  };
})(window);
