/**
 * Skool: gyorsabb "Remove from group" (ugyanaz a hivatalos UI, csak nem kézzel).
 *
 * A Skool adminban NINCS "select all + remove". A súgó szerint is egyesével kell:
 * Members → MEMBERSHIP ⚙️ → Remove from group → REMOVE.
 * Ban-t NE használd helyette: a Ban megakadályozza, hogy újra csatlakozzanak.
 *
 * Használat (a te gépeden, bejelentkezve owner/adminként):
 * 1. Nyisd meg: https://www.skool.com/CSOPORTNEVED/-/members
 * 2. F12 → Console
 * 3. Ezt a fájlt másold be, Enter
 * 4. Először hagyjad LIMIT = 1-en, és nézd meg, hogy a jó ember esik ki
 * 5. Ha stimmel, állítsd LIMIT = 243-ra, és futtasd újra
 *
 * Leállítás közben: a konzolba írd be:  window.__SKOOL_STOP = true
 *
 * Ezt a Cloud Agent NEM tudja helyetted megnyomni: a Skool session a te
 * böngésződben van, nem ezen a távoli gépen.
 */
(async function skoolRemoveFromGroup() {
  const LIMIT = 1;
  const DELAY_MS = 1400;
  const KEEP_NAME_PARTS = [
    // Ide írd a saját nevedet / adminok nevét, akiket NEM szabad kivenni.
    // Példa: "Webvezer", "Kulcs"
  ];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const norm = (el) =>
    (el?.innerText || el?.textContent || "").replace(/\s+/g, " ").trim();
  const visible = (el) => {
    if (!el || !(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  const clickables = () =>
    [...document.querySelectorAll("button, a, [role='button'], li, div, span")].filter(visible);

  const findByText = (pattern) =>
    clickables().find((el) => pattern.test(norm(el)));

  const membershipButtons = () =>
    clickables().filter((el) => {
      const label = `${norm(el)} ${el.getAttribute("aria-label") || ""} ${el.getAttribute("title") || ""}`;
      return /membership/i.test(label);
    });

  const nearbyText = (el) => {
    const card = el.closest("a, article, li, [data-testid]") || el.parentElement?.parentElement || el.parentElement;
    return norm(card);
  };

  const shouldKeep = (btn) => {
    const hay = nearbyText(btn).toLowerCase();
    return KEEP_NAME_PARTS.some((part) => part && hay.includes(String(part).toLowerCase()));
  };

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

  if (!/\/-\/members/i.test(location.pathname)) {
    alert("Nyisd meg a csoport Members oldalát: /CSOPORT/-/members — utána futtasd újra.");
    return;
  }

  const ok = confirm(
    `Ez a script a hivatalos Skool gombokat nyomja:\nMEMBERSHIP → Remove from group → REMOVE\n\nMostani limit: ${LIMIT} fő\nBan-t NEM nyom.\n\nElőször LIMIT=1-gyel tesztelj.\nFolytatod?`
  );
  if (!ok) return;

  window.__SKOOL_STOP = false;
  let removed = 0;
  let emptyRounds = 0;

  while (removed < LIMIT && !window.__SKOOL_STOP) {
    const buttons = membershipButtons().filter((btn) => !shouldKeep(btn));
    if (!buttons.length) {
      const next = findByText(/^next$/i);
      if (next && emptyRounds < 8) {
        next.click();
        emptyRounds += 1;
        await sleep(DELAY_MS * 2);
        continue;
      }
      break;
    }

    emptyRounds = 0;
    buttons[0].scrollIntoView({ block: "center" });
    await sleep(200);
    buttons[0].click();
    await sleep(DELAY_MS);

    const ban = findByText(/^ban from group$/i);
    const removeItem = findByText(/^remove from group$/i);
    if (!removeItem) {
      throw new Error("Nem látom a Remove from group sort. Lehet, hogy nem adminként vagy belépve, vagy bezárult a menü.");
    }
    if (ban && removeItem) {
      removeItem.click();
    } else {
      removeItem.click();
    }

    await sleep(500);
    await clickWhen(/^remove$/i);
    removed += 1;
    console.log(`[skool-remove] ${removed}/${LIMIT} kész`);
    await sleep(DELAY_MS);
  }

  alert(`Kész. Eltávolítva: ${removed} fő.\nHa kevesebb, mint a limit, lapozz Next-re, vagy növeld a LIMIT-et és futtasd újra.`);
})();
