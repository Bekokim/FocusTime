from django.db.backends.postgresql.base import DatabaseWrapper as PostgreSQLDatabaseWrapper


SCHEMA = 'focustime'


class DatabaseWrapper(PostgreSQLDatabaseWrapper):
    def init_connection_state(self):
        super().init_connection_state()
        # Session poolers may ignore search_path in the startup parameters.
        with self.connection.cursor() as cursor:
            cursor.execute(f'SET search_path TO {self.ops.quote_name(SCHEMA)}')
