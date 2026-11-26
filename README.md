# FocusTime

Таймер Pomodoro на Django. Выберите фокус, короткий или длинный перерыв. Завершённые фокус-сессии попадают в историю и учитываются в прогрессе к дневной цели.

В гостевом режиме история и настройки хранятся в текущем браузере. После входа Django сохраняет данные в настроенной базе. По умолчанию используется SQLite, а с `DATABASE_URL` приложение работает с Supabase PostgreSQL.

## Запуск в Windows

Из папки проекта выполните команды в PowerShell. В этой папке уже есть виртуальное окружение `venv`.

```powershell
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py runserver
```

Откройте [FocusTime](http://127.0.0.1:8000/).

Если нужно заново создать окружение, выполните `python -m venv venv`, затем `.\venv\Scripts\python.exe -m pip install -r requirements.txt`.

## Supabase

1. Установите зависимости командой `.\venv\Scripts\python.exe -m pip install -r requirements.txt`.
2. Скопируйте `.env.example` в `.env`. В панели Supabase откройте **Connect → Session pooler**. Укажите в `DATABASE_URL` адрес PostgreSQL на порту 5432. Можно оставить пароль в строке подключения в URL-кодировке или указать его отдельно в `DATABASE_PASSWORD`, убрав из URI двоеточие и заполнитель пароля между именем пользователя и `@`. Храните `.env` локально или задайте эти переменные в настройках среды запуска. [Документация по подключению Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Создайте схему и примените миграции. Команду можно повторять при обновлении приложения.

   ```powershell
   .\venv\Scripts\python.exe manage.py setup_supabase
   .\venv\Scripts\python.exe manage.py runserver
   ```

Django открывает SSL-соединение с PostgreSQL. Таблицы пользователей, сессий Django, фокуса и настроек находятся в отдельной схеме `focustime`. Оставляйте эту схему вне списка **Exposed schemas**. Авторизация выполняется через Django. [Документация о схемах Supabase](https://supabase.com/docs/guides/api/using-custom-schemas)

## Проверка

```powershell
.\venv\Scripts\python.exe manage.py test --settings=core.test_settings
```

Тесты используют временную SQLite в памяти, даже когда приложение настроено на Supabase.
