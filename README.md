# Tablero de Supervisión (COMINVI · Mina Aranzazu)

Acceso con usuario y clave. Esta página **no contiene datos del personal**: después de entrar, el servidor
(Supabase) entrega solo el tablero asignado al usuario, con una sesión que se cierra tras 10 minutos sin uso.

- `acceso.js`: inicio de sesión, cambio de clave obligatorio al primer ingreso, cierre por inactividad.
- Los usuarios se administran solo desde el artefacto master (alta, bloqueo, restablecer clave, bitácora).
- `supabaseUrl` y `anonKey` en `<script id="conf">` son públicos por diseño: solo permiten llamar las
  funciones de inicio de sesión; las tablas no están expuestas.
