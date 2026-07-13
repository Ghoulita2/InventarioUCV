# Sistema de Inventario de Donaciones - Veterinaria UCV

Este proyecto es una aplicación web interactiva diseñada para la gestión de donaciones (ingresos y egresos) de insumos veterinarios y médicos. Utiliza **React** en el frontend, **Supabase** como base de datos con triggers de cálculo de stock en tiempo real en **PostgreSQL**, y está preparado para ser desplegado de forma estática en **Vercel**.

El proyecto migra automáticamente los datos de un inventario inicial desde un archivo Excel (`inventario veterinaria .xlsx`) y procesa los egresos acumulados desde un archivo de texto (`Egresos no registrados.txt`).

---

## Estructura del Proyecto

- `import_to_supabase.js`: Script en Node.js para migrar el inventario inicial del Excel y registrar los egresos del TXT en Supabase.
- `supabase_setup.sql`: Sentencias SQL para ejecutar en el panel de Supabase (creación de tablas, índices, triggers y cálculo automático de stock).
- `frontend/`: Aplicación Single Page Application (SPA) en React creada con Vite.
  - `frontend/src/App.jsx`: Interfaz de usuario interactiva (Dashboard, buscador predictivo con lupa, historial de transacciones, consola de egresos importados).
  - `frontend/src/index.css`: Sistema de diseño visual premium en Vanilla CSS con glassmorphism y micro-animaciones.
- `.env.example`: Plantilla de variables de entorno para conectar con Supabase.

---

## Guía de Instalación y Configuración

### Paso 1: Configuración de la Base de Datos en Supabase
1. Ve a tu consola de [Supabase](https://supabase.com) y crea un nuevo proyecto.
2. Abre la sección de **SQL Editor** en el menú izquierdo de Supabase.
3. Haz clic en **New query**, abre el archivo [`supabase_setup.sql`](file:///C:/Users/guill/OneDrive/Documentos/GitHub/Dianostico%20-%20Operadores%20locales/InventarioUCV/supabase_setup.sql), copia todo su contenido y pégalo en el editor.
4. Haz clic en **Run**. Esto creará las tablas `products` y `transactions` con sus respectivos índices y los disparadores de PostgreSQL para el cálculo automático de stock.

### Paso 2: Configuración de Variables de Entorno
1. Crea un archivo llamado `.env` en la **raíz del proyecto** (donde está `package.json`).
2. Agrega las credenciales de tu proyecto de Supabase (las puedes encontrar en **Project Settings > API**):
   ```env
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_KEY=tu-service-role-key-aqui
   ```
   *(Nota: Se recomienda usar la `service_role` key para la migración inicial ya que permite insertar registros sin restricciones de políticas de seguridad. Mantén esta clave privada y no la subas a GitHub).*

### Paso 3: Ejecución de la Migración Inicial de Datos
El script leerá el archivo Excel y el TXT de egresos, creará los productos (los no encontrados se registrarán con stock inicial en 0, editable posteriormente) y registrará todas las transacciones de salida, actualizando el stock de forma automática.

1. Instala las dependencias en la raíz del proyecto corriendo:
   ```bash
   npm install
   ```
2. Ejecuta el script de migración:
   ```bash
   node import_to_supabase.js
   ```
3. Deberías ver un mensaje de éxito confirmando la cantidad de productos y transacciones importadas.

### Paso 4: Ejecución del Frontend
1. Ve a la carpeta del frontend:
   ```bash
   cd frontend
   ```
2. Si es la primera vez, instala las dependencias:
   ```bash
   npm install
   ```
3. Inicia el servidor de desarrollo local:
   ```bash
   npm run dev
   ```
4. Abre la dirección web que se muestra en tu consola (usualmente `http://localhost:5173`).
5. **Conexión en caliente:** Al entrar a la web, si las variables del entorno no están cargadas, la aplicación te mostrará un panel de bienvenida para ingresar la **URL de Supabase** y la **Anon Key** (puedes usar la anon key pública aquí). Estos datos se guardarán de forma segura en el `localStorage` del navegador para que no tengas que escribirlos de nuevo.

---

## Características de la Aplicación

1. **Dashboard Moderno**: Muestra el total de productos, movimientos realizados, número de artículos en stock crítico (menos de 0.2 cajas) y agotados.
2. **Buscador con "Lupa" Interactiva**: Ubicado en la parte superior del inventario, permite filtrar instantáneamente por coincidencia de texto y cuenta con un botón interactivo de lupa.
3. **Control por Cajas y Unidades**: Los productos pueden ser controlados en cajas completas o unidades sueltas (ej. Guantes o Jeringas). La aplicación calcula automáticamente el factor de fracción restando de forma exacta el stock.
4. **Historial de Transacciones**: Histórico de todos los movimientos de entradas y salidas con opción de eliminarlos (lo cual revierte su efecto de stock automáticamente en la base de datos).
5. **Consola de Egresos Importados**: Panel especial para revisar qué egresos del archivo de texto se registraron, con marcas visuales de cuáles productos se crearon con stock 0 para que puedas editarlos.
6. **Exportación Flexible**: Descarga del reporte actual de productos filtrados en formato **Excel** (`.xlsx`) o **PDF** con diseño corporativo de una sola página.
