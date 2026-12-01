"use client";

import { useState } from "react";
import { loadMetrika } from "@/lib/metrika";

const KEY = "mashuk-cookie-consent";
const YEAR = 60 * 60 * 24 * 365;

type Choice = "accepted" | "declined";

/** Cookie Метрики, которые нужно убрать при отзыве согласия. */
const ANALYTIC = ["_ym_uid", "_ym_d", "_ym_isad", "_ym_visorc"];

/**
 * Домен верхнего уровня для удаления cookie, которые Метрика ставит
 * на `.mashuk.online`, а не на конкретный поддомен.
 */
function topDomain(): string {
  const parts = window.location.hostname.split(".").filter(Boolean);
  return parts.length >= 2 ? `.${parts.slice(-2).join(".")}` : "";
}

/** Отзыв согласия должен убирать и уже поставленные cookie аналитики. */
function dropAnalytics(): void {
  const domain = topDomain();
  for (const piece of document.cookie.split(";")) {
    const name = piece.split("=")[0]?.trim();
    if (!name || !ANALYTIC.some((prefix) => name.startsWith(prefix))) continue;
    document.cookie = `${name}=; path=/; max-age=0`;
    if (domain) document.cookie = `${name}=; path=/; domain=${domain}; max-age=0`;
  }
}

/**
 * Смена решения по cookie с самой страницы политики.
 *
 * Выбор хранится там же, где его пишет полоса согласия (localStorage + cookie),
 * поэтому после перезагрузки сервер отрисует страницу без полосы и без пикселя
 * Метрики. Перезагрузка нужна ещё и затем, чтобы выгрузить уже загруженный
 * счётчик: убрать tag.js из работающей страницы нельзя.
 */
export function CookieSettings({ initial = null }: { initial?: Choice | null }) {
  const [choice, setChoice] = useState<Choice | null>(initial);
  const [busy, setBusy] = useState(false);

  function apply(next: Choice) {
    setBusy(true);
    window.localStorage.setItem(KEY, next);
    document.cookie = `${KEY}=${next}; path=/; max-age=${YEAR}; samesite=lax`;
    if (next === "accepted") {
      setChoice(next);
      loadMetrika();
      window.location.reload();
      return;
    }
    dropAnalytics();
    setChoice(next);
    window.location.reload();
  }

  const status =
    choice === "accepted"
      ? "Сейчас аналитика включена: Яндекс.Метрика загружается при открытии страниц."
      : choice === "declined"
        ? "Сейчас включены только необходимые cookie: аналитика не загружается."
        : "Решение ещё не принято: на сайте показывается полоса согласия, аналитика не загружается.";

  return (
    <div className="rounded-[18px] border border-[var(--field-line)] bg-[var(--color-sky-tint)] p-5">
      <p className="m-0 text-[15px] leading-[1.55] text-ink" aria-live="polite">
        {status}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => apply("accepted")}
          disabled={busy || choice === "accepted"}
          className="min-h-9 rounded-full bg-navy px-5 text-[13px] font-semibold text-white transition-colors hover:bg-navy-deep disabled:opacity-45"
        >
          Разрешить аналитику
        </button>
        <button
          type="button"
          onClick={() => apply("declined")}
          disabled={busy || choice === "declined"}
          className="min-h-9 rounded-full border border-[var(--field-line)] px-4 text-[13px] font-medium text-navy transition-colors hover:bg-white disabled:opacity-45"
        >
          Только необходимые
        </button>
      </div>
      <p className="m-0 mt-3 text-meta text-ink-soft">
        Решение можно поменять в любой момент. Отзыв согласия удаляет cookie аналитики
        из этого браузера.
      </p>
    </div>
  );
}
