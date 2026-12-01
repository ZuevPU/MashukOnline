/**
 * Яндекс.Метрика: счётчик портала.
 *
 * ID и параметры инициализации взяты из кода, который Метрика выдаёт
 * в «Настройках счётчика». Загрузка — только после явного согласия на cookie
 * (152-ФЗ), поэтому счётчик вставляется из JS, а не статическим тегом.
 */

export const YM_ID = 114808859;

/** Заглушка счётчика, которую создаёт код Метрики до загрузки tag.js. */
type YmFn = ((...args: unknown[]) => void) & { a?: unknown[]; l?: number };

declare global {
  interface Window {
    ym?: YmFn;
    dataLayer?: unknown[];
  }
}

/** Счётчик инициализирован: заглушка уже создана, вызовы можно копить. */
export function isMetrikaReady(): boolean {
  return typeof window !== "undefined" && typeof window.ym === "function";
}

/**
 * Загружает счётчик. Повторный вызов безопасен: код Метрики сам не даёт
 * вставить tag.js дважды, а здесь добавлена ещё и явная проверка.
 */
export function loadMetrika(): void {
  if (typeof window === "undefined" || isMetrikaReady()) return;

  // Параметр ecommerce: "dataLayer" требует наличия массива dataLayer.
  // Создаём его заранее: счётчик пишет туда события, не падая на undefined.
  window.dataLayer = window.dataLayer || [];

  const src = `https://mc.yandex.ru/metrika/tag.js?id=${YM_ID}`;
  const code =
    "(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','" +
    src +
    "','ym');" +
    `ym(${YM_ID},'init',{ssr:true,webvisor:true,clickmap:true,ecommerce:"dataLayer",referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true});`;

  const script = document.createElement("script");
  script.textContent = code;
  document.head.appendChild(script);
}

/**
 * Просмотр страницы при клиентской навигации Next.js.
 *
 * Счётчик отправляет просмотр только при загрузке страницы, а App Router
 * меняет URL без перезагрузки. Поэтому каждую смену маршрута отмечаем вручную,
 * иначе в Метрике будет виден только первый экран за визит.
 * Вызовы до согласия на cookie игнорируются: счётчика ещё нет.
 */
export function metrikaHit(url?: string): void {
  if (!isMetrikaReady()) return;
  const target = url ?? window.location.href;
  window.ym?.(YM_ID, "hit", target);
}

/**
 * Цель Метрики (`reachGoal`). Параметр `params` — для визитных параметров цели.
 * Вызывается из обработчиков действий: отправка заявки, регистрация и т.п.
 */
export function metrikaGoal(goal: string, params?: Record<string, unknown>): void {
  if (!isMetrikaReady()) return;
  window.ym?.(YM_ID, "reachGoal", goal, params);
}
