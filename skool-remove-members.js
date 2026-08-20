/**
 * Skool: csak FREE tagok "Remove from group"-ja.
 *
 * Mást TILOS kivenni: admin, online-szűrő, free trial, monthly, annual,
 * 1-time, fizetős tier, Cancelling / Churned / Banned fül.
 *
 * A script először kinyitja a Filters ablakot, Reset to default, bepipálja
 * CSAK a "Free" státuszt, APPLY, és csak utána megy a listán.
 * A listán a ... menü → Remove from group → REMOVE (NEM Ban).
 *
 * Használat (a te gépeden, bejelentkezve owner/adminként):
 * 1. Nyisd meg: https://www.skool.com/CSOPORTNEVED/-/members
 * 2. Maradj az Active fülön
 * 3. F12 → Console, másold be ezt a fájlt, Enter
 * 4. Először hagyjad LIMIT = 1-en
 * 5. Ha a kiesett ember tényleg Free volt, állítsd LIMIT-et a Free létszámra
 *
 * Leállítás:  window.__SKOOL_STOP = true
 */
(async function skoolRemoveFreeMembersOnly() {
  const LIMIT = 1;
  const DELAY_MS = 1400;
  const KEEP_NAME_PARTS = [
    // Saját név / adminok, akiket soha nem szabad kivenni.
  ];

  const FORBIDDEN_IN_ROW = [
    /\bfree trials?\b/i,
    /\bmonthly\b/i,
    /\bannual\b/i,
    /\b1-time\b/i,
    /\bone[-\s]?time\b/i,
    /\bpaid\b/i,
    /\bpremium\b/i,
    /\bvip\b/i,
    /\badmin\b/i,
    /\bcancell?ing\b/i,
    /\bchurned\b/i,
    /\bbanned\b/i,
  ];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const norm = (el) =>
    (el?.innerText || el?.textContent || "").replace(/\s+/g, " ").trim();
  const visible = (el) => {
    if (!el || !(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      return false;
    }
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  const allVisible = (sel = "button, a, [role='button'], [role='checkbox'], input, label, li, div, span") =>
    [...document.querySelectorAll(sel)].filter(visible);

  const clickables = () =>
    allVisible("button, a, [role='button'], [role='menuitem'], [role='option'], [role='checkbox'], label, li, div, span");

  const findByText = (pattern, root = document) =>
    [...root.querySelectorAll("button, a, [role='button'], [role='menuitem'], [role='checkbox'], label, li, div, span")]
      .filter(visible)
      .find((el) => pattern.test(norm(el)));

  const exactIn = (root, text) =>
    [...root.querySelectorAll("button, a, [role='button'], [role='checkbox'], label, li, div, span")]
      .filter(visible)
      .filter((el) => norm(el).toLowerCase() === text.toLowerCase())
      .sort((a, b) => norm(a).length - norm(b).length)[0];

  const clickWhen = async (pattern, timeoutMs = 10000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (window.__SKOOL_STOP) throw new Error("Leállítva (__SKOOL_STOP).");
      const el = findByText(pattern);
      if (el) {
        el.click();
        return el;
      }
      await sleep(120);
    }
    throw new Error("Nem jelent meg a gomb: " + pattern);
  };

  const filtersPanel = () => {
    const heading = allVisible("h1, h2, h3, div, span, p").find((el) => /^filters$/i.test(norm(el)));
    let root = heading;
    for (let i = 0; i < 14 && root; i++) {
      const text = norm(root);
      if (/reset to default/i.test(text) && /\bapply\b/i.test(text)) return root;
      root = root.parentElement;
    }
    return [...document.querySelectorAll("[role='dialog'], [role='presentation'], div")]
      .filter(visible)
      .find((el) => /^filters\b/i.test(norm(el)) && /reset to default/i.test(norm(el)));
  };

  const applyFreeOnlyFilter = async () => {
    const filterBtn = findByText(/^filters?$/i);
    if (!filterBtn) throw new Error("A Filter gomb nem található a Members oldalon.");
    filterBtn.click();
    await sleep(700);

    let panel = filtersPanel();
    const waitUntil = Date.now() + 8000;
    while (!panel && Date.now() < waitUntil) {
      await sleep(150);
      panel = filtersPanel();
    }
    if (!panel) throw new Error("A Filters ablak nem nyílt meg.");

    const reset = findByText(/reset to default/i, panel);
    if (reset) {
      reset.click();
      await sleep(500);
      panel = filtersPanel();
      if (!panel) {
        filterBtn.click();
        await sleep(700);
        panel = filtersPanel();
      }
      if (!panel) throw new Error("Reset után a Filters ablak eltűnt.");
    }

    const forbiddenChecks = ["Admins", "Online", "Free trials", "Monthly", "Annual", "1-time", "Standard", "Premium", "VIP"];
    for (const label of forbiddenChecks) {
      const el = exactIn(panel, label);
      if (!el) continue;
      const checked =
        el.getAttribute("aria-checked") === "true" ||
        el.closest("[aria-checked='true']") ||
        el.querySelector("input[type='checkbox']:checked");
      if (checked) el.click();
    }

    const free = exactIn(panel, "Free");
    if (!free) throw new Error('A Filters ablakban nem találom a pontos "Free" státuszt (Free trials az más).');
    const freeTrials = exactIn(panel, "Free trials");
    if (freeTrials && (free === freeTrials || free.contains(freeTrials))) {
      throw new Error("A Free és a Free trials összekeveredett — nem folytatom.");
    }

    const freeAlready =
      free.getAttribute("aria-checked") === "true" ||
      !!free.closest("[aria-checked='true']") ||
      !!free.querySelector("input[type='checkbox']:checked");
    if (!freeAlready) free.click();
    await sleep(250);

    const apply = findByText(/^apply$/i, panel) || findByText(/^apply$/i);
    if (!apply) throw new Error("APPLY gomb nincs a Filters ablakban.");
    apply.click();
    await sleep(DELAY_MS * 1.5);
  };

  const rowFrom = (el) =>
    el.closest("li, article, tr, [role='listitem'], [data-testid]") ||
    el.parentElement?.parentElement?.parentElement ||
    el.parentElement?.parentElement ||
    el.parentElement;

  const shouldSkipRow = (row) => {
    const hay = norm(row);
    if (KEEP_NAME_PARTS.some((part) => part && hay.toLowerCase().includes(String(part).toLowerCase()))) {
      return "keep-list";
    }
    if (FORBIDDEN_IN_ROW.some((re) => re.test(hay))) return "forbidden-status";
    return null;
  };

  const menuButtons = () => {
    const buttons = allVisible("button, a, [role='button']");
    const labeled = buttons.filter((btn) => {
      const text = norm(btn);
      const label = `${text} ${btn.getAttribute("aria-label") || ""} ${btn.getAttribute("title") || ""}`;
      if (/membership/i.test(label)) return true;
      if (/^(more|options|menu|settings)$/i.test(label.trim())) return true;
      if (text === "..." || text === "⋯" || text === "•••" || text === "⋮") return true;
      return false;
    });
    if (labeled.length) return labeled;

    const handleNodes = allVisible("a, div, span, p").filter((el) => /^@[a-z0-9._-]+$/i.test(norm(el)));
    const rows = [...new Set(handleNodes.map(rowFrom))];
    const kebabs = [];
    for (const row of rows) {
      if (shouldSkipRow(row)) continue;
      const btns = [...row.querySelectorAll("button, [role='button']")].filter(visible);
      const kebab =
        btns.find((btn) => ["...", "⋯", "•••", "⋮", ""].includes(norm(btn))) || btns[btns.length - 1];
      if (kebab) kebabs.push(kebab);
    }
    return kebabs;
  };

  const removeOneFromMenu = async () => {
    await sleep(DELAY_MS);
    if (findByText(/^ban from group$/i) && !findByText(/^remove from group$/i)) {
      throw new Error("Csak Ban látszik, Remove from group nem — leállok, hogy senkit se tiltsak ki.");
    }
    let removeItem = findByText(/^remove from group$/i);
    if (!removeItem) {
      const membership =
        findByText(/^membership$/i) ||
        findByText(/membership settings/i) ||
        findByText(/remove from group/i);
      if (membership) {
        membership.click();
        await sleep(DELAY_MS);
      }
      removeItem = findByText(/^remove from group$/i);
    }
    if (!removeItem) {
      throw new Error("Nem látom a Remove from group sort. Nem folytatom, hogy ne nyúljak nem-Free taghoz.");
    }
    removeItem.click();
    await sleep(500);
    await clickWhen(/^remove$/i);
  };

  if (!/\/-\/members/i.test(location.pathname)) {
    alert("Nyisd meg a csoport Members oldalát: /CSOPORT/-/members — utána futtasd újra.");
    return;
  }

  const activeTab = findByText(/^active\b/i);
  if (activeTab) {
    const selected =
      activeTab.getAttribute("aria-selected") === "true" ||
      /active/i.test(activeTab.className) ||
      true;
    if (selected) activeTab.click();
    await sleep(400);
  }

  const ok = confirm(
    "Csak a Filters → Free státuszú Active tagokat veszi ki.\n" +
      "Free trials / Monthly / Annual / 1-time / Admin / Ban: NEM.\n\n" +
      `Mostani LIMIT: ${LIMIT} (először 1-gyel tesztelj).\nFolytatod?`
  );
  if (!ok) return;

  window.__SKOOL_STOP = false;
  await applyFreeOnlyFilter();

  let removed = 0;
  let skipped = 0;
  let emptyRounds = 0;

  while (removed < LIMIT && !window.__SKOOL_STOP) {
    const menus = menuButtons();
    const target = menus.find((btn) => !shouldSkipRow(rowFrom(btn)));
    if (!target) {
      const next = findByText(/^next$/i);
      if (next && emptyRounds < 10) {
        next.click();
        emptyRounds += 1;
        await sleep(DELAY_MS * 2);
        continue;
      }
      break;
    }

    emptyRounds = 0;
    const reason = shouldSkipRow(rowFrom(target));
    if (reason) {
      skipped += 1;
      target.dataset.skoolSkip = "1";
      continue;
    }

    target.scrollIntoView({ block: "center" });
    await sleep(200);
    target.click();
    await removeOneFromMenu();
    removed += 1;
    console.log(`[skool-remove] Free tag kivéve: ${removed}/${LIMIT} (kihagyva: ${skipped})`);
    await sleep(DELAY_MS);
  }

  alert(`Kész. Csak Free szűrővel eltávolítva: ${removed} fő.\nKihagyva (tiltott státusz / keep lista): ${skipped}.`);
})();
