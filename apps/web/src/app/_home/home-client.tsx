"use client";

import { useEffect } from "react";
import { HOME } from "./content";

const slug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Remembers what the visitor typed so login and onboarding can prefill it. */
function startSignup(email: string, store: string) {
  try {
    if (store) localStorage.setItem("sc_store_name", store);
  } catch {}
  const q = new URLSearchParams({ next: "/onboarding" });
  if (email) q.set("email", email);
  location.href = `/login?${q}`;
}

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll(s)] as T[];

function scrollToId(id: string) {
  const e = document.getElementById(id);
  if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - 80, behavior: "smooth" });
}

export function HomeClient({ theme }: { theme: "light" | "dark" | "system" }) {
  // Some preview styles key off <html data-theme>; keep it in step with the admin setting.
  useEffect(() => {
    const html = document.documentElement;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      html.dataset.theme = theme === "system" ? (mq.matches ? "dark" : "light") : theme;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      delete html.dataset.theme;
    };
  }, [theme]);

  useEffect(() => {
    const off: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(
      k: K,
      f: (e: WindowEventMap[K]) => void,
      o?: AddEventListenerOptions,
    ) => {
      addEventListener(k, f, o);
      off.push(() => removeEventListener(k, f));
    };

    // Sticky header shadow
    const nav = () => $(".mnav")?.classList.toggle("sc", scrollY > 24);
    on("scroll", nav, { passive: true });
    nav();

    // Hero: two slides, phone screens cross-fade, category tabs
    const hero = $("#hero");
    const ctl = $$<HTMLButtonElement>("#hctl button");
    const tabs = $("#htabs");
    const hl = tabs?.querySelector<HTMLElement>(".hl");
    const ph = $$<HTMLElement>("#phones .scr");
    let s = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let locked = false;
    let cat = "fashion";
    const put = (i: number, key: string, html: string) => {
      const sc = ph[i];
      if (!sc || sc.dataset.k === key) return;
      sc.dataset.k = key;
      const old = [...sc.children];
      sc.insertAdjacentHTML("beforeend", html);
      const n = sc.lastElementChild as HTMLElement | null;
      if (old.length && n) {
        n.classList.add("new");
        void n.offsetWidth;
        n.classList.remove("new");
        setTimeout(() => {
          for (const o of old) o.remove();
        }, 460);
      }
    };
    const setPh = () => {
      if (s === 0) {
        HOME.s1.forEach((h, i) => {
          put(i, HOME.s1k[i] ?? String(i), h);
        });
      } else {
        (HOME.sl2[cat as keyof typeof HOME.sl2] ?? HOME.sl2.fashion).forEach((x, i) => {
          put(i, x.k, x.h);
        });
      }
    };
    const moveHl = () => {
      const b = tabs?.querySelector<HTMLElement>("[aria-selected=true]");
      if (!b || !hl) return;
      hl.style.width = `${b.offsetWidth}px`;
      hl.style.transform = `translateX(${b.offsetLeft}px)`;
    };
    const go = (n: number) => {
      if (!hero) return;
      s = n;
      hero.dataset.s = String(n);
      if (n) hero.classList.remove("ent");
      ctl.forEach((b, i) => {
        b.classList.toggle("on", i === n);
        b.classList.toggle("done", i < n);
        const x = b.querySelector<HTMLElement>("b");
        if (x) {
          x.style.animation = "none";
          void x.offsetWidth;
          x.style.animation = "";
        }
      });
      setPh();
      if (n === 1) setTimeout(moveHl, 50);
      clearTimeout(timer);
      if (!locked) timer = setTimeout(() => go(n ? 0 : 1), 7000);
    };
    ctl.forEach((b, i) => {
      b.onclick = () => {
        locked = false;
        go(i);
      };
    });
    if (tabs)
      tabs.onclick = (e) => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
        if (!b) return;
        locked = true;
        clearTimeout(timer);
        ctl[1]?.classList.add("done");
        ctl[1]?.classList.remove("on");
        for (const x of tabs.querySelectorAll("button")) x.setAttribute("aria-selected", String(x === b));
        cat = b.dataset.cat ?? "fashion";
        moveHl();
        setPh();
      };
    if (hero) {
      hero.onmouseenter = () => {
        hero.classList.add("paused");
        clearTimeout(timer);
      };
      hero.onmouseleave = () => {
        hero.classList.remove("paused");
        if (!locked) timer = setTimeout(() => go(s ? 0 : 1), 3500);
      };
      let tx: number | null = null;
      hero.addEventListener("touchstart", (e) => (tx = e.touches[0]?.clientX ?? null), { passive: true });
      hero.addEventListener("touchend", (e) => {
        if (tx == null) return;
        const d = (e.changedTouches[0]?.clientX ?? tx) - tx;
        if (Math.abs(d) > 50) {
          locked = false;
          go(d < 0 ? 1 : 0);
        }
        tx = null;
      });
    }
    on("keydown", (e) => {
      if ((e.target as HTMLElement).matches("input")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(0);
    });
    on("resize", moveHl);
    off.push(() => clearTimeout(timer));
    go(0);

    // Mobile drawer
    const drw = $("#drw");
    const scr = $("#dscrim");
    const hb = $("#hb");
    const dopen = (o: boolean) => {
      drw?.classList.toggle("on", o);
      scr?.classList.toggle("on", o);
      drw?.setAttribute("aria-hidden", String(!o));
      hb?.setAttribute("aria-expanded", String(o));
      document.body.style.overflow = o ? "hidden" : "";
      if (o) setTimeout(() => drw?.querySelector<HTMLElement>("[data-dx]")?.focus(), 50);
    };
    if (hb) hb.onclick = () => dopen(true);
    if (scr) scr.onclick = () => dopen(false);
    if (drw)
      drw.onclick = (e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("a,button");
        if (!t) return;
        if ("dx" in t.dataset) return dopen(false);
        dopen(false);
        if (t.dataset.sc) setTimeout(() => scrollToId(t.dataset.sc ?? ""), 250);
      };
    on("keydown", (e) => {
      if (e.key === "Escape") {
        dopen(false);
        $("#modal")?.classList.remove("on");
      }
    });
    off.push(() => {
      document.body.style.overflow = "";
    });

    // Desktop claim form
    const claim = $<HTMLFormElement>("#claim");
    if (claim)
      claim.onsubmit = (e) => {
        e.preventDefault();
        const [em, st] = [...claim.querySelectorAll("input")].map((i) => i.value.trim());
        startSignup(em ?? "", st ?? "");
      };

    // Modal (mobile "Launch My Store")
    const modal = $("#modal");
    const mbox = $("#mbox");
    if (modal)
      modal.onclick = (e) => {
        const t = e.target as HTMLElement;
        if (t === modal || t.closest("[data-x]")) modal.classList.remove("on");
      };
    const openLaunch = () => {
      if (!mbox || !modal) return;
      mbox.innerHTML = `<h2>Launch your store <button data-x aria-label="Close">✕</button></h2><p style="color:var(--mut);margin:-6px 0 16px">Free to start. You can change everything later.</p><form id="lmf" class="lf"><div class="f"><label for="lme">Email</label><input id="lme" type="email" required autocomplete="email" placeholder="you@example.com"></div><div class="f"><label for="lms">Store name</label><input id="lms" required autocomplete="off" placeholder="e.g. Zuri Luxe"><div class="hint">Your link: <b id="lml">kobacart.com/s/yourbrand</b></div></div><button class="btn" style="width:100%;color:#fff">Launch My Store</button></form>`;
      modal.classList.add("on");
      const lms = $<HTMLInputElement>("#lms");
      const lml = $("#lml");
      if (lms && lml)
        lms.oninput = () => (lml.textContent = `kobacart.com/s/${slug(lms.value) || "yourbrand"}`);
      setTimeout(() => $<HTMLInputElement>("#lme")?.focus(), 80);
      const f = $<HTMLFormElement>("#lmf");
      if (f)
        f.onsubmit = (e) => {
          e.preventDefault();
          startSignup($<HTMLInputElement>("#lme")?.value.trim() ?? "", lms?.value.trim() ?? "");
        };
    };

    // Buttons inside the page
    const app = $("#app");
    let all = false;
    if (app)
      app.onclick = (e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("button");
        if (!t || t.closest("#drw")) return;
        if (t.dataset.sc) scrollToId(t.dataset.sc);
        else if ("launch" in t.dataset) openLaunch();
        else if (t.dataset.use) startSignup("", "");
        else if ("more" in t.dataset) {
          all = !all;
          const g = $("#tgrid");
          if (g) g.innerHTML = all ? HOME.all : HOME.top;
          t.textContent = all ? "Show fewer" : `View all ${HOME.count} templates`;
          if (!all) scrollToId("templates");
        }
      };

    return () => {
      for (const f of off) f();
    };
  }, []);
  return null;
}
