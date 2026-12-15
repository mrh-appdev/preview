/**
 * FamCare emergency resources — links and dial only (ADR-005).
 * No embedded first-aid steps. No iframes.
 */
(function (global) {
  "use strict";
  const React = global.React;
  const h = React.createElement;

  const OFFICIAL_LINKS = [
    {
      id: "redcross",
      zh: "香港紅十字會",
      en: "Hong Kong Red Cross",
      href: "https://www.redcross.org.hk/"
    },
    {
      id: "dh",
      zh: "衞生署",
      en: "Department of Health",
      href: "https://www.dh.gov.hk/"
    },
    {
      id: "ha",
      zh: "醫院管理局",
      en: "Hospital Authority",
      href: "https://www.ha.org.hk/"
    },
    {
      id: "fsd",
      zh: "消防處",
      en: "Fire Services Department",
      href: "https://www.hkfsd.gov.hk/"
    }
  ];

  function EmergencyResourcesPanel({ lang, onClose, Icon }) {
    const isZh = lang === "zh";
    const IconEl = Icon || global.Icon;
    return h(
      "div",
      {
        className: "fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-slate-950/50 p-3",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": isZh ? "急救資源" : "Emergency resources"
      },
      h(
        "div",
        {
          className: "w-full max-w-md rounded-2xl bg-[#FDF8F2] shadow-xl border border-[#EADBC6] overflow-hidden"
        },
        h(
          "div",
          { className: "flex items-center justify-between px-4 py-3 border-b border-[#EADBC6] bg-white" },
          h("h2", { className: "text-base font-extrabold text-[#2C241E]" }, isZh ? "急救資源" : "Emergency resources"),
          onClose &&
            h(
              "button",
              {
                type: "button",
                onClick: onClose,
                className: "min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600",
                "aria-label": isZh ? "關閉" : "Close"
              },
              IconEl ? h(IconEl, { name: "X", className: "w-5 h-5" }) : "×"
            )
        ),
        h(
          "div",
          { className: "p-4 space-y-4" },
          // (1) Dial 999
          h(
            "a",
            {
              href: "tel:999",
              className:
                "fc-large-action w-full bg-[#D9534F] text-white font-extrabold text-lg rounded-xl min-h-[60px] flex items-center justify-center gap-2 shadow-sm"
            },
            isZh ? "一鍵撥打 999" : "Call 999"
          ),
          // (2) Official links
          h(
            "div",
            { className: "space-y-2" },
            h("p", { className: "text-xs font-bold uppercase tracking-wide text-[#6B5E55]" }, isZh ? "權威機構" : "Official sources"),
            OFFICIAL_LINKS.map((link) =>
              h(
                "a",
                {
                  key: link.id,
                  href: link.href,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  className:
                    "block min-h-[44px] px-4 py-3 rounded-xl bg-white border border-[#EADBC6] text-[#2C241E] font-semibold text-sm hover:bg-[#F6EFE2]"
                },
                isZh ? link.zh : link.en
              )
            )
          ),
          // (3) Disclaimer only — no first-aid steps
          h(
            "p",
            {
              className: "text-[12px] leading-relaxed text-[#6B5E55] bg-white border border-[#EADBC6] rounded-xl px-3 py-2.5",
              role: "note"
            },
            isZh
              ? "FamCare 唔提供醫療建議。緊急情況請即撥 999 或前往急症室。以上連結會開啟外部網站。"
              : "FamCare does not provide medical advice. In an emergency call 999 or go to A&E. Links open external sites."
          )
        )
      )
    );
  }

  global.FamCareEmergency = {
    EmergencyResourcesPanel,
    OFFICIAL_LINKS
  };
})(typeof window !== "undefined" ? window : globalThis);
