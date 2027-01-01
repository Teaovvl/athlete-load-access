# Шпаргалка к защите (Assignment 3)

## Демо за 5 минут
1. `npm run dev` → страница входа, три кнопки демо-аккаунтов.
2. **Manager** → Athletes: быстро ввести `mason` → в URL появился `?q=mason`, раскрыть *Request monitor* (1 запрос на 5 букв).
   Выбрать Position = Defender, Sort = ACWR → кнопка «Назад» браузера возвращает предыдущий фильтр.
3. Открыть спортсмена → вкладки Overview / Workload / Sessions (вложенные маршруты, общий макет) → несколько раз «Next →» (старые запросы отменяются) → «Back to the list» возвращает тот же поиск, из кеша.
4. Попробовать `/admin/users` → экран 403.
5. **Athlete** → сразу попадает на свой профиль, в меню только 3 пункта. Вручную открыть `/athletes/a1`, `/sensor-log` → 403.
6. **Admin** → Administration → Roles and permissions (матрица), Audit log (видны отказы спортсмена), смена роли пользователя.
7. `npm test` → 51 тест зелёный.

## Вероятные вопросы
- **Где debounce?** `AthleteSearchToolbar.tsx`, `useDebouncedValue(text, 300)` перед записью в URL.
- **Где switchMap?** `useAthleteSearch.ts`: `return () => promise.abort()` + проверка `requestId` в `athleteSearchSlice.ts`.
- **Зачем два механизма?** abort экономит сеть, но ответ может успеть прийти до отмены; requestId гарантирует, что устаревший ответ не попадёт на экран.
- **Где catchError?** `rejectWithValue(toErrorInfo(error))` в thunk → `status: 'failed'` → `ErrorState` с Retry. 403 → отдельное сообщение.
- **Почему query string, а не useState?** закладки, ссылки, перезагрузка, Back/Forward; один источник правды.
- **Как сохраняется навигация?** URL-фильтры, `location.state.from`, кеш 60 с, `ScrollRestoration`, адрес возврата после 401.
- **Где lazy?** `routes.tsx`: все страницы `React.lazy`; guard стоит выше, поэтому админ-чанки не скачиваются у других ролей (проверено: 0 / 0 / 4).
- **Можно ли обойти guard?** Да, клиент контролирует пользователь. Поэтому mock API сам проверяет права (401/403), тесты бьют в API напрямую.
- **Почему проверка по разрешениям, а не по ролям?** новая роль = правка одной таблицы `permissions.ts`.
- **Двойные запросы в dev?** React StrictMode запускает эффекты дважды только в разработке; первый сразу отменяется. Замеры — на production-сборке.
- **Слабые места:** токен в localStorage (XSS), общая таблица прав клиента и mock-сервера, mock сбрасывается при перезагрузке.
