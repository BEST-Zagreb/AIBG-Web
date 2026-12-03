// AIBG XI – ponašanje stranice. Bez frameworka i build koraka.
// Sadržaj koji se mijenja tijekom godine je u /data/*.json (vidi README).
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children) if (child) node.append(child);
    return node;
  }

  async function loadJSON(path, fallback) {
    try {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch (err) {
      console.warn("Ne mogu učitati " + path, err);
      return fallback;
    }
  }

  const fmtDate = (iso) => {
    const d = new Date(iso);
    return `${d.getDate()}. ${d.getMonth() + 1}.`;
  };
  const fmtDateLong = (iso) =>
    new Date(iso).toLocaleDateString("hr-HR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zagreb" });

  // ── Izbornik ────────────────────────────────────────────
  function initNav() {
    const toggle = $(".nav-toggle");
    const nav = $("#izbornik");
    if (!toggle || !nav) return;
    const close = () => { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); };
    toggle.addEventListener("click", () => {
      const open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

    // Označi aktivnu sekciju u izborniku
    const links = $$('a[href^="#"]', nav);
    const targets = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    if (!("IntersectionObserver" in window) || !targets.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((a) => a.setAttribute("aria-current", String(a.hash === "#" + entry.target.id)));
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    targets.forEach((t) => io.observe(t));
  }

  // ── Prijave: gumb se sam uključi na dan otvaranja ───────
  function initPrijave(cfg) {
    const p = cfg.prijave || {};
    const now = Date.now();
    const opens = p.otvaranje ? Date.parse(p.otvaranje) : NaN;
    const closes = p.zatvaranje ? Date.parse(p.zatvaranje) : NaN;
    const buttons = $$("[data-prijava]");
    const note = $("[data-prijava-tekst]");

    let state = "uskoro";
    if (!Number.isNaN(closes) && now > closes) state = "zatvoreno";
    else if (!Number.isNaN(opens) && now >= opens) state = p.link ? "otvoreno" : "uskoro-link";

    for (const btn of buttons) {
      if (state === "otvoreno") {
        btn.textContent = "Prijavi se";
        btn.href = p.link;
        btn.removeAttribute("aria-disabled");
        btn.target = "_blank";
        btn.rel = "noopener";
      } else {
        btn.setAttribute("aria-disabled", "true");
        btn.href = "/#o-aibg";
        btn.textContent =
          state === "zatvoreno" ? "Prijave zatvorene" :
          state === "uskoro-link" ? "Prijave uskoro" :
          !Number.isNaN(opens) ? `Prijave od ${fmtDate(opens)}` : "Prijave uskoro";
      }
    }
    if (!note) return;
    note.replaceChildren();
    if (state === "otvoreno" && !Number.isNaN(closes)) {
      note.append("Prijave su otvorene do ", el("strong", { text: fmtDateLong(closes) }));
    } else if (state === "zatvoreno") {
      note.append("Prijave su zatvorene. Vidimo se na natjecanju!");
    } else if (state === "uskoro-link") {
      note.append("Prijave se otvaraju uskoro.");
    } else if (!Number.isNaN(opens)) {
      note.append("Prijave se otvaraju ", el("strong", { text: fmtDateLong(opens) }));
    } else {
      note.append("Prijave se otvaraju uskoro.");
    }
  }

  function initLokacija(cfg) {
    const node = $("[data-lokacija]");
    if (node && cfg.lokacija) node.textContent = cfg.lokacija;
  }

  // ── FAQ ─────────────────────────────────────────────────
  function renderFAQ(items) {
    const root = $("[data-faq]");
    if (!root) return;
    const visible = (items || []).filter((i) => i.pitanje && i.odgovor);
    root.replaceChildren(...visible.map((item, idx) =>
      el("details", { open: idx === 0 },
        el("summary", { text: item.pitanje }),
        el("p", { class: "faq__answer", text: item.odgovor }))));
    if (!visible.length) root.closest("section").hidden = true;
  }

  // ── Raspored ────────────────────────────────────────────
  function renderRaspored(data) {
    const days = (data && data.dani) || [];
    const usable = days.filter((d) => d.stavke && d.stavke.length);
    if (!usable.length) return;
    $$('[data-needs="raspored"]').forEach((n) => (n.hidden = false));
    const tabs = $("[data-raspored-tabs]");
    const panels = $("[data-raspored-paneli]");
    usable.forEach((day, i) => {
      const id = `dan-${i + 1}`;
      const tab = el("button", {
        class: "tab", type: "button", role: "tab", id: `${id}-tab`,
        "aria-controls": id, "aria-selected": String(i === 0), tabindex: i === 0 ? "0" : "-1",
      }, el("span", { text: day.dan }), el("span", { class: "tab__arrow", "aria-hidden": "true" }), el("span", { text: day.datum }));
      const list = el("ol", { class: "schedule", id, role: "tabpanel", "aria-labelledby": `${id}-tab`, hidden: i !== 0 });
      for (const s of day.stavke) {
        list.append(el("li", { class: "card" + (s.istaknuto ? " is-highlight" : "") },
          el("span", { class: "schedule__time", text: s.vrijeme }),
          el("span", { class: "schedule__what", text: s.naziv })));
      }
      tabs.append(tab);
      panels.append(list);
    });
    const select = (tab) => {
      $$(".tab", tabs).forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      tab.focus();
    };
    tabs.addEventListener("click", (e) => { const t = e.target.closest(".tab"); if (t) select(t); });
    tabs.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const all = $$(".tab", tabs);
      const i = all.indexOf(document.activeElement);
      select(all[(i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length]);
    });
  }

  // ── Partneri ────────────────────────────────────────────
  function renderPartneri(list) {
    const root = $("[data-partneri]");
    if (!root || !list || !list.length) return;
    $$('[data-needs="partneri"]').forEach((n) => (n.hidden = false));
    root.replaceChildren(...list.map((p) => {
      const inner = p.logo
        ? el("img", { src: p.logo, alt: p.naziv, loading: "lazy" })
        : el("span", { class: "partner__name", text: p.naziv });
      return p.url
        ? el("a", { class: "card partner", href: p.url, rel: "noopener", target: "_blank" }, inner)
        : el("div", { class: "card partner" }, inner);
    }));
    root.hidden = false;
  }

  const TURNSTILE_TEST_KEY = "1x00000000000000000000AA"; // Cloudflare testni ključ, uvijek prolazi
  function initPartnerForm(cfg) {
    const pc = cfg.partneri || {};
    const box = $("[data-partner-box]");
    const form = $("[data-partner-form]");
    if (!box || !form) return;
    const contact = pc.kontaktEmail || "aibg@best.hr";
    const subject = encodeURIComponent("Partnerstvo AIBG XI");
    for (const a of $$("[data-partner-mail]")) {
      a.href = `mailto:${contact}?subject=${subject}`;
      a.textContent = contact;
    }

    const status = $("[data-partner-status]", form);
    const setStatus = (text, kind) => { status.textContent = text; status.className = "form__status" + (kind ? " is-" + kind : ""); };

    // Dok Worker nije postavljen (forma: false), gumb otvori posjetiteljev program za e-mail
    // s pripremljenom porukom, pa upit svejedno stigne do nas.
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const siteKey = local ? TURNSTILE_TEST_KEY : pc.turnstileSiteKey;
    const live = Boolean(pc.forma && siteKey);

    let widgetId = null;
    if (live) {
      const holder = $("[data-turnstile]", form);
      window.aibgTurnstileReady = () => {
        widgetId = window.turnstile.render(holder, {
          sitekey: siteKey, action: "partner", theme: "dark", language: "hr", appearance: "interaction-only",
        });
      };
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=aibgTurnstileReady";
      s.async = true;
      document.head.append(s);
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        setStatus("Upišite ispravnu e-mail adresu.", "error");
        return;
      }
      const data = new FormData(form);
      if (!live) {
        const body = `Pozdrav,\n\nzainteresirani smo za partnerstvo na AIBG-u XI. Javite nam se na ${data.get("email")}.\n`;
        location.href = `mailto:${contact}?subject=${subject}&body=${encodeURIComponent(body)}`;
        setStatus(`Otvaramo vaš program za e-mail. Ako se ništa ne otvori, pišite nam na ${contact}.`, "ok");
        return;
      }
      if (!data.get("cf-turnstile-response")) {
        setStatus("Pričekajte trenutak da se provjera završi pa pokušajte ponovno.", "error");
        return;
      }
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      setStatus("Šaljem…");
      try {
        const res = await fetch("/api/partner", { method: "POST", body: data });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.ok) throw new Error(out.greska || "Slanje nije uspjelo.");
        const email = String(data.get("email"));
        if (window.turnstile && widgetId !== null) window.turnstile.remove(widgetId);
        box.replaceChildren(
          el("h2", { class: "form__title", text: "Hvala na interesu!" }),
          el("div", { class: "form__done" },
            el("p", { text: `Javit ćemo vam se s ponudom na ${email}.` }),
            el("p", { text: `Ako vam se žuri, pišite nam izravno na ${contact}.` })));
      } catch (err) {
        setStatus(`${err.message} Možete nam pisati i izravno na ${contact}.`, "error");
        btn.disabled = false;
        if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
      }
    });
  }

  // ── Galerija s pregledom ────────────────────────────────
  function renderGalerija(items) {
    const root = $("[data-galerija]");
    const dialog = $("[data-lightbox]");
    if (!root || !items || !items.length) return;
    const decos = $$(".gallery__deco", root);
    const buttons = items.map((it, i) => el("button", { class: "gallery__item", type: "button", "data-i": String(i), "aria-label": `Povećaj: ${it.opis}` },
      el("img", { src: it.mala, alt: it.opis, loading: "lazy", decoding: "async", width: "640", height: "427" })));
    root.replaceChildren(...buttons, ...decos);
    if (!dialog || typeof dialog.showModal !== "function") return;
    const img = $("[data-lightbox-img]", dialog);
    let current = 0;
    const show = (i) => {
      current = (i + items.length) % items.length;
      img.src = items[current].src;
      img.alt = items[current].opis;
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".gallery__item");
      if (!b) return;
      show(Number(b.dataset.i));
      dialog.showModal();
    });
    $("[data-lightbox-prev]", dialog).addEventListener("click", () => show(current - 1));
    $("[data-lightbox-next]", dialog).addEventListener("click", () => show(current + 1));
    $("[data-lightbox-close]", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") show(current + 1);
      if (e.key === "ArrowLeft") show(current - 1);
    });
  }

  // ── Organizacijski tim ──────────────────────────────────
  function renderTim(members) {
    const track = $("[data-tim]");
    if (!track || !members || !members.length) return;
    const initials = (name) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    track.replaceChildren(...members.map((m) => el("article", { class: "member" },
      el("div", { class: "card member__photo" },
        m.slika ? el("img", { src: m.slika, alt: m.ime, loading: "lazy", width: "600", height: "600" })
                : el("span", { class: "member__initials", "aria-hidden": "true", text: initials(m.ime) })),
      el("h3", { class: "member__name", text: m.ime }),
      el("p", { class: "member__role", text: m.uloga }),
      m.email ? el("a", { class: "member__mail", href: `mailto:${m.email}`, text: m.email }) : null)));

    const prev = $("[data-tim-prev]");
    const next = $("[data-tim-next]");
    const step = () => (track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + 31 : 300);
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
      const overflow = max > 0;
      prev.style.visibility = next.style.visibility = overflow ? "visible" : "hidden";
    };
    prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  // ── Pregled s lokalno instaliranim Neuropol X (?font=x, isključuje se s ?font=default) ──
  // Datoteka fonta se ne poslužuje: preglednik koristi font instaliran na računalu posjetitelja.
  function initFontPreview() {
    const q = new URLSearchParams(location.search).get("font");
    try {
      if (q === "x") localStorage.setItem("aibg-font", "x");
      if (q === "default") localStorage.removeItem("aibg-font");
      if (localStorage.getItem("aibg-font") !== "x") return;
    } catch {
      if (q !== "x") return;
    }
    document.documentElement.classList.add("font-x");
    document.fonts.load('48px "Neuropol X lokalni"').then(() => {
      const ok = document.fonts.check('48px "Neuropol X lokalni"');
      const off = new URL(location.href);
      off.searchParams.set("font", "default");
      document.body.append(el("div", { class: "font-badge", role: "status" },
        el("span", { text: ok ? "Pregled: Neuropol X (s vašeg računala)" : "Neuropol X nije instaliran na ovom računalu" }),
        el("a", { href: off.pathname + off.search + off.hash, text: "isključi" })));
    });
  }

  // ── Pokretanje ──────────────────────────────────────────
  // Svaki dio se pokreće samo ako stranica ima njegovu sekciju.
  const sections = [
    ["[data-faq]", "/data/faq.json", [], renderFAQ],
    ["[data-raspored-tabs]", "/data/raspored.json", { dani: [] }, renderRaspored],
    ["[data-partneri]", "/data/partneri.json", [], renderPartneri],
    ["[data-galerija]", "/data/galerija.json", [], renderGalerija],
    ["[data-tim]", "/data/tim.json", [], renderTim],
  ];

  document.addEventListener("DOMContentLoaded", async () => {
    initFontPreview();
    initNav();
    $$("[data-godina]").forEach((n) => (n.textContent = String(new Date().getFullYear())));

    const lists = sections
      .filter(([sel]) => $(sel))
      .map(([, path, fallback, render]) => loadJSON(path, fallback).then(render));
    const cfg = await loadJSON("/data/config.json", {});
    initPrijave(cfg);
    initLokacija(cfg);
    initPartnerForm(cfg);
    await Promise.all(lists);
  });
})();
