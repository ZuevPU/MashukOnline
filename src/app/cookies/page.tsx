import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { CookieSettings } from "@/components/site/CookieSettings";

export const metadata: Metadata = {
  title: "Политика использования файлов cookie",
  description:
    "Какие файлы cookie использует портал mashuk.online, зачем они нужны, сколько хранятся и как изменить или отозвать согласие на аналитику.",
};

type Choice = "accepted" | "declined";

/** Строка таблицы cookie: имя, категория, назначение, срок. */
const ROWS: { name: string; kind: "Необходимый" | "Аналитический"; purpose: string; term: string }[] = [
  {
    name: "mashuk_session",
    kind: "Необходимый",
    purpose: "Вход в личный кабинет: в cookie лежит только случайный идентификатор сессии, данные пользователя остаются на сервере.",
    term: "30 дней",
  },
  {
    name: "mashuk-cookie-consent",
    kind: "Необходимый",
    purpose: "Запоминает выбор в отношении cookie, чтобы полоса согласия не появлялась при каждом переходе.",
    term: "12 месяцев",
  },
  {
    name: "pgate_<адрес программы>",
    kind: "Необходимый",
    purpose: "Открывает материалы закрытой программы после ввода пароля. Подпись в cookie перестаёт действовать при смене пароля.",
    term: "30 дней",
  },
  {
    name: "form_gate_<код формы>",
    kind: "Необходимый",
    purpose: "Даёт доступ к форме, защищённой паролем, — например к анкете мероприятия для приглашённых.",
    term: "30 дней",
  },
  {
    name: "_ym_uid",
    kind: "Аналитический",
    purpose: "Яндекс.Метрика: обезличенный идентификатор посетителя, чтобы отличать новых гостей от вернувшихся.",
    term: "1 год",
  },
  {
    name: "_ym_d",
    kind: "Аналитический",
    purpose: "Яндекс.Метрика: дата первого визита посетителя.",
    term: "1 год",
  },
  {
    name: "_ym_isad",
    kind: "Аналитический",
    purpose: "Яндекс.Метрика: признак того, что в браузере включён блокировщик рекламы, — чтобы корректно считать статистику.",
    term: "20 часов",
  },
  {
    name: "_ym_visorc_*",
    kind: "Аналитический",
    purpose: "Яндекс.Метрика: работа Вебвизора — записи действий на странице для разбора проблем с интерфейсом.",
    term: "30 минут",
  },
];

export default async function CookiePolicyPage() {
  const stored = (await cookies()).get("mashuk-cookie-consent")?.value;
  const initial: Choice | null = stored === "accepted" || stored === "declined" ? stored : null;

  return (
    <section className="section">
      <div className="wrap max-w-215">
        <p className="eyebrow">Правовая информация</p>
        <h1 className="section-title section-title--tight">Политика использования файлов cookie</h1>
        <p className="mt-4 mb-10 text-meta text-ink-soft">Действует с 1 декабря 2026 года.</p>

        <div className="prose-brand flex flex-col gap-6">
          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">1. Общие сведения</h2>
            <p className="m-0">
              Настоящая Политика описывает, как Автономная некоммерческая организация «Центр знаний
              «Машук» (ОГРН 1237700661956, ИНН 9701261021; далее — Оператор) использует файлы cookie
              и аналогичные технологии на портале{" "}
              <a href="https://mashuk.online" className="ml-1">
                mashuk.online
              </a>
              . Она дополняет{" "}
              <Link href="/privacy">Политику в отношении обработки персональных данных</Link> и не
              заменяет её.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">2. Что такое cookie</h2>
            <p className="m-0">
              Cookie — небольшой текстовый файл, который сайт сохраняет в браузере. При следующем
              заходе браузер возвращает его сайту, и тот узнаёт, например, что вы уже вошли в личный
              кабинет или уже ответили на вопрос о cookie. Сами по себе cookie не содержат ваших
              персональных данных: в них хранится идентификатор или отметка о выборе.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              3. Основания обработки и согласие
            </h2>
            <p className="m-0">
              Обработка сведений, которые передаются вместе с cookie (в том числе IP-адреса и
              идентификаторов), ведётся на основании статьи 6 Федерального закона от 27.07.2006
              № 152-ФЗ «О персональных данных» — с согласия пользователя. Согласие на аналитические
              cookie даётся отдельным действием, кнопкой «Принять» в полосе согласия, и не
              объединяется с согласием на обработку персональных данных в формах заявок.
            </p>
            <p className="m-0 mt-3">
              Необходимые cookie обеспечивают работу функции, которую вы запросили: вход в кабинет,
              доступ к материалам программы. Без них сайт не может оказать эту услугу, поэтому для
              них согласие не требуется. Отказ от аналитики не ограничивает доступ к сайту и его
              сервисам.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              4. Какие cookie мы используем
            </h2>
            <p className="m-0">
              Ниже — полный перечень, соответствующий текущей версии портала. Если состав меняется,
              мы обновляем эту таблицу.
            </p>

            <div className="mt-4 overflow-x-auto rounded-[18px] border border-[var(--field-line)] bg-white">
              <table className="w-full min-w-180 border-collapse text-left align-top">
                <caption className="sr-only">
                  Файлы cookie портала mashuk.online: назначение, категория и срок хранения
                </caption>
                <thead className="bg-[var(--color-sky-tint)]">
                  <tr>
                    {["Файл", "Категория", "Назначение", "Срок"].map((title) => (
                      <th
                        key={title}
                        scope="col"
                        className="px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-navy"
                      >
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.name} className="border-t border-[var(--field-line)]">
                      <th scope="row" className="px-4 py-3 align-top font-mono text-[13px] font-medium text-navy">
                        {row.name}
                      </th>
                      <td className="px-4 py-3 align-top text-[14px] leading-[1.5] text-ink">
                        <span
                          className={
                            row.kind === "Необходимый"
                              ? "whitespace-nowrap rounded-full bg-[var(--color-sky-tint)] px-2.5 py-1 text-[12px] font-semibold text-navy"
                              : "whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-ink-soft ring-1 ring-[var(--field-line)]"
                          }
                        >
                          {row.kind}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-[14px] leading-[1.5] text-ink">{row.purpose}</td>
                      <td className="whitespace-nowrap px-4 py-3 align-top text-[14px] text-ink-soft">{row.term}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="m-0 mt-3 text-meta text-ink-soft">
              Кроме cookie браузер сохраняет выбор о согласии в localStorage — по тому же ключу
              <code className="mx-1 rounded bg-[var(--color-sky-tint)] px-1.5 py-0.5 text-[12px]">mashuk-cookie-consent</code>
              — иначе решение терялось бы при очистке cookie.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              5. Аналитика: Яндекс.Метрика
            </h2>
            <p className="m-0">
              Для обезличенной статистики посещений используется Яндекс.Метрика, счётчик
              № 114808859, включая Вебвизор, карту кликов и отслеживание переходов. Счётчик
              загружается только после того, как вы нажали «Принять»: до этого запросы к
              <code className="mx-1 rounded bg-[var(--color-sky-tint)] px-1.5 py-0.5 text-[12px]">mc.yandex.ru</code>
              не отправляются. Обработку данных по поручению Оператора ведёт ООО «Яндекс»;
              данные хранятся на серверах в Российской Федерации. Статистика используется, чтобы
              понять, какие разделы востребованы и где интерфейс вызывает затруднения.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              6. Как изменить или отозвать решение
            </h2>
            <p className="m-0">
              Выбор можно поменять в любой момент. Для этого не нужно писать в поддержку:
            </p>
            <div className="mt-4">
              <CookieSettings initial={initial} />
            </div>
            <p className="m-0 mt-3">
              Отзыв согласия не влияет на законность обработки, которая уже состоялась, и не
              ограничивает доступ к сайту.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              7. Как отключить cookie в браузере
            </h2>
            <p className="m-0">
              Все cookie можно запретить в настройках браузера — в разделе о конфиденциальности и
              данных сайтов. Там же удаляется уже сохранённое. После этого часть функций перестанет
              работать: не получится войти в личный кабинет и открыть материалы программ,
              защищённые паролем.
            </p>
            <ul className="m-0 mt-3 flex list-disc flex-col gap-1 pl-5">
              <li>Яндекс Браузер: Настройки → Сайты → Расширенные настройки сайтов → Cookie;</li>
              <li>Chrome: Настройки → Конфиденциальность и безопасность → Файлы cookie;</li>
              <li>Firefox: Настройки → Приватность и защита → Куки и данные сайтов;</li>
              <li>Safari: Настройки → Конфиденциальность → Управление данными сайтов;</li>
              <li>Edge: Настройки → Файлы cookie и разрешения сайтов.</li>
            </ul>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              8. Изменение Политики
            </h2>
            <p className="m-0">
              Оператор вправе изменять настоящую Политику: например, когда на портале появляется
              новый сервис или меняется состав cookie. Актуальная редакция всегда размещена на этой
              странице, дата вступления в силу указана в начале. Если изменение затрагивает
              аналитические cookie, мы снова спросим согласие.
            </p>
          </div>

          <div>
            <h2 className="m-0 mb-2 font-display text-title-sm font-semibold text-navy">
              9. Контакты
            </h2>
            <p className="m-0">
              Вопросы об использовании cookie и обработке персональных данных: АНО «Центр знаний
              «Машук»,{" "}
              <a href="mailto:online@czmashuk.ru">online@czmashuk.ru</a>. Обращение можно также
              отправить через{" "}
              <Link href="/support">форму технической поддержки</Link>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
