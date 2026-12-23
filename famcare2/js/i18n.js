(function () {
  'use strict';

  const zh = {
    'nav.today': '今日',
    'nav.health': '健康',
    'nav.care': '照護',
    'nav.meds': '藥物',
    'nav.settings': '設定',
    'greet.morning': '早安',
    'greet.afternoon': '午安',
    'greet.evening': '晚安',
    'today.family': '家庭',
    'today.allClear': '今日一切正常',
    'today.timelineEmpty': '今日尚未有記錄',
    'today.timelineHint': '用右下角 + 快速記錄',
    'empty.noMembers': '還沒有家庭成員',
    'empty.noMembersHint': '先到設定頁加入家人，開始使用 FamCare',
    'empty.goSettings': '前往設定',
    'settings.title': '設定',
    'settings.addMember': '加入成員',
    'settings.name': '姓名',
    'settings.relation': '關係',
    'settings.avatar': '頭像（emoji）',
    'settings.submit': '加入',
    'settings.palette': '調色盤',
    'settings.theme': '主題',
    'settings.lang': '語言',
    'settings.themeLight': '淺色',
    'settings.themeDark': '深色',
    'settings.langZh': '繁體中文',
    'settings.langEn': 'English',
    'settings.memberAdded': '已加入成員',
    'member.back': '返回',
    'stub.coming': '即將推出',
    'stub.desc': '此功能將於後續版本提供',
    'fab.toast': '快速記錄即將推出',
    'rel.child': '子女',
    'rel.parent': '父母',
    'rel.spouse': '配偶',
    'rel.other': '其他',
    'rel.baby': '寶寶',
    'rel.self': '自己'
  };

  const en = {
    'nav.today': 'Today',
    'nav.health': 'Health',
    'nav.care': 'Care',
    'nav.meds': 'Meds',
    'nav.settings': 'Settings',
    'greet.morning': 'Good morning',
    'greet.afternoon': 'Good afternoon',
    'greet.evening': 'Good evening',
    'today.family': 'Family',
    'today.allClear': 'All clear today',
    'today.timelineEmpty': 'No records yet today',
    'today.timelineHint': 'Tap + to quick-log',
    'empty.noMembers': 'No family members yet',
    'empty.noMembersHint': 'Add family members in Settings to get started',
    'empty.goSettings': 'Go to Settings',
    'settings.title': 'Settings',
    'settings.addMember': 'Add member',
    'settings.name': 'Name',
    'settings.relation': 'Relation',
    'settings.avatar': 'Avatar (emoji)',
    'settings.submit': 'Add',
    'settings.palette': 'Palette',
    'settings.theme': 'Theme',
    'settings.lang': 'Language',
    'settings.themeLight': 'Light',
    'settings.themeDark': 'Dark',
    'settings.langZh': '繁體中文',
    'settings.langEn': 'English',
    'settings.memberAdded': 'Member added',
    'member.back': 'Back',
    'stub.coming': 'Coming soon',
    'stub.desc': 'This feature will be available in a future update',
    'fab.toast': 'Quick log coming soon',
    'rel.child': 'Child',
    'rel.parent': 'Parent',
    'rel.spouse': 'Spouse',
    'rel.other': 'Other',
    'rel.baby': 'Baby',
    'rel.self': 'Self'
  };

  let current = 'zh';

  function t(key) {
    const dict = current === 'en' ? en : zh;
    return dict[key] != null ? dict[key] : key;
  }

  function setLang(lang) {
    current = lang === 'en' ? 'en' : 'zh';
    document.documentElement.lang = current === 'en' ? 'en' : 'zh-HK';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k);
    });
    if (window.FamCare && window.FamCare.store) {
      window.FamCare.store.update(function (s) {
        s.settings.lang = current;
      });
    }
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.i18n = {
    get current() { return current; },
    zh: zh,
    en: en,
    t: t,
    setLang: setLang
  };
})();
