# JuegaLibre

Portal en español neutro para descubrir juegos independientes gratuitos. La primera etapa se enfoca en arcade; el catálogo deja espacio para sumar otros géneros.

## Marca y dirección

- **Nombre propuesto:** JuegaLibre. Es provisional: comprueba dominio y marcas en los países donde vayas a operar antes de anunciarlo.
- **Frase:** “Juegos para jugar. Ideas para descubrir.”
- **Logo:** botón de juego color lima y palabra JuegaLibre en blanco y violeta (`logo.svg`, `logo-mark.svg`).
- **Estilo:** fondo azul noche, acentos lima/violeta, arte ilustrado, navegación breve y tarjetas claras para jugar o descargar.
- **Español:** interfaz `es-419`, con voz neutral para América Latina.

## Para quién

1. Personas que quieren una partida corta desde el celular y prefieren no instalar nada.
2. Aficionados a juegos arcade y retro que buscan récords, retos de habilidad y nuevos títulos.
3. Desarrolladores independientes que quieren publicar un juego pequeño y llegar a jugadores de habla hispana.
4. Visitantes que regresan a buscar lanzamientos, recomendaciones y juegos para descargar.

Prioriza carga rápida, botones grandes, controles de teclado/táctiles y conexión móvil. Todavía no se fija un rango de edad; define las reglas para menores antes de abrir registros en toda la región.

## Secciones incluidas

- Portada destacada y catálogo con búsqueda/filtros.
- Fichas publicadas desde la base de datos; modo navegador aislado o descarga ZIP gratuita.
- Registro e inicio de sesión con correo y contraseña a través de Supabase Auth.
- CMS privado para que un administrador edite los juegos, cargue portadas/ZIP y actualice el mensaje inicial.
- Panel de estadísticas optativas por país aproximado, navegador, sistema operativo, dispositivo y modo navegador/aplicación web instalada.
- Borradores de aviso de privacidad y condiciones de uso. Ambos contienen campos por completar y no deben considerarse textos jurídicos finales.

La membresía gratuita queda registrada como `free`. No existe cobro ni membresía premium en esta versión.
El registro guarda fecha y versión de aceptación de las políticas (`draft-2026-11`); actualiza esa versión y publica los textos legales finales antes de abrir altas.

## Arquitectura

- Web estática en `portal-juegos/`, preparada para Vercel y un repositorio público independiente.
- Supabase Auth, Postgres, Row Level Security y Storage para cuentas, catálogo y archivos.
- Función de Vercel `api/analytics.js` para obtener el país que Vercel aproxima a partir de la conexión. El navegador no envía ni la base de datos ni su clave privilegiada.
- `config.js` contiene solo la URL y la clave pública/publishable de Supabase. No es secreto y puede quedar en el repositorio.
- La clave `service_role` se usa únicamente en una variable secreta de Vercel para guardar eventos optativos. Nunca la subas al repositorio ni la pongas en `config.js`.
- Los archivos del catálogo son públicos y descargables, como corresponde a juegos gratuitos. Las políticas de Storage dejan cargar/borrar solo a administradores.
- Las partidas web se enlazan por URL HTTPS y se muestran dentro de un iframe aislado. El paquete ZIP descargable se carga a Storage; esta primera versión no descomprime un ZIP para alojar por sí sola todos sus archivos web.

Supabase está autoalojado en Hostinger. Su endpoint HTTPS debe ser público, estable y tener certificado TLS para que Vercel y los navegadores puedan conectarse. La web usa la API de Supabase, nunca una conexión SQL directa desde el navegador a Hostinger. Auth, Postgres y Storage deben estar activos en esa instalación.

## Preparación técnica

1. Crea o confirma el proyecto Supabase y la URL HTTPS pública. Ejecuta `supabase/schema.sql` en el SQL Editor.
2. Crea una cuenta de administrador desde la pantalla de registro. Confirma el correo si Auth lo solicita. En el SQL Editor asigna el rol manualmente:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin'
   from auth.users
   where lower(email) = lower('TU_CORREO_ADMIN')
   on conflict (user_id) do update set role = 'admin';
   ```

3. Reemplaza en `config.js` `TU-PROYECTO` y `TU_CLAVE_PUBLISHABLE` por la URL y la clave pública/publishable del proyecto. No uses `service_role` allí.
4. En Supabase Auth configura la URL principal del portal y la URL de redirección de confirmación para el dominio final. Configura correo SMTP para entregar confirmaciones y recuperación de contraseña de forma fiable.
5. En Vercel importa el repositorio con raíz `portal-juegos/` si el repositorio contiene más carpetas. Configura estas variables de entorno como **Production** y, si corresponde, Preview:

   | Variable | Valor |
   | --- | --- |
   | `SUPABASE_URL` | URL HTTPS de tu proyecto Supabase |
   | `SUPABASE_SECRET_KEY` | Clave secreta del servidor; solo en Vercel. Si tu instalación solo expone la clave antigua, usa `SUPABASE_SERVICE_ROLE_KEY` |
   | `PORTAL_ORIGIN` | Origen público exacto, por ejemplo `https://tu-dominio.com`, sin `/` final |

6. Añade el dominio propio a Vercel, configura los DNS que indique Vercel y actualiza `PORTAL_ORIGIN` y las URL permitidas de Supabase Auth.
7. Completa los datos legales/contacto en `privacidad.html` y `terminos.html`, fija plazos de conservación, edad objetivo y proceso para reclamos de derechos de autor.
8. Publica solo juegos propios o con autorización/licencia de distribución. Para que el botón **Jugar** funcione, el juego debe estar publicado en una URL HTTPS que permita el iframe; para descargarlo, carga el ZIP desde el CMS.

No compartas contraseñas ni claves privadas en el chat o en GitHub. Supabase autoalojado guarda sus variables internas en el `.env` de Docker Compose en Hostinger; no se crean desde el SQL Editor. La aplicación guarda su clave del servidor en las variables secretas de Vercel. La creación y conexión del repositorio público y el despliegue final requieren tu cuenta de GitHub/Vercel y el nombre definitivo del repositorio/dominio.

## Datos de analítica

La medición no se envía hasta aceptar el banner de analítica. Guarda país aproximado, navegador, sistema operativo, clase de dispositivo, página, dominio de referencia y modo de acceso. La base de datos no guarda IP, coordenadas GPS ni el agente de usuario completo. La app no solicita ubicación precisa; si una función futura la necesita, debe añadirse como permiso separado y opcional. El administrador puede consultar agregados desde el CMS.

El plazo de retención de analítica está pendiente de definir antes del lanzamiento. El proveedor de alojamiento puede procesar datos de red para entrega y seguridad, según sus propias condiciones y ajustes.

Los cuatro juegos visibles cuando `config.js` todavía tiene valores de ejemplo son maquetas para revisar el catálogo; sustitúyelos por juegos reales autorizados antes de activar la web. El repositorio público también necesita una licencia para el código fuente; esa licencia no cubre juegos, marcas, música ni imágenes de terceros.
