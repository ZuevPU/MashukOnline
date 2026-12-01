"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { metrikaHit } from "@/lib/metrika";

/**
 * Досылает просмотр при клиентской навигации между страницами.
 *
 * Счётчик сообщает о просмотре только при загрузке документа, а Next.js
 * перерисовывает страницу без перезагрузки. Первый проход пропускаем: этот
 * просмотр уже отправил сам счётчик при инициализации.
 * Пока согласия на cookie нет, metrikaHit молча ничего не делает.
 */
export function MetrikaPageViews() {
  const pathname = usePathname();
  const skipFirst = useRef(true);

  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    metrikaHit();
  }, [pathname]);

  return null;
}
