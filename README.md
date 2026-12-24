# 🎯 HostHunter

**HostHunter** es una extensión de Chrome rápida e intuitiva diseñada para auditores web, analistas de infraestructura y profesionales de ciberseguridad/OSINT. Con un solo clic, inspecciona dominios y recopila información clave sobre registro, hosting, subdominios y análisis de seguridad.

---

## 🚀 Características

- 🖱️ **Clic Izquierdo (Panel Unificado):** Con un solo clic en el icono de la extensión mientras visitas cualquier sitio web, HostHunter abre **una sola página propia** con todas las fuentes reunidas:
  - 🔍 **Whois:** Datos del registrador y dominio ([Whois.com](https://www.whois.com)).
  - 🌐 **Hosting:** Proveedor de alojamiento web ([Hosting-Checker](https://hosting-checker.net)).
  - 📡 **Subdominios:** Búsqueda y descubrimiento de subdominios ([Digger.tools](https://digger.tools)).
  - 🛡️ **SecurityTrails:** Búsqueda por dominio raíz / apex domain ([SecurityTrails](https://securitytrails.com)).
  - 🧪 **Web-Check:** Análisis técnico completo ([web-check.xyz](https://web-check.xyz)).
- 🧭 **Resumen centralizado:** datos clave del dominio en un solo lugar, sin salir del panel:
  - Registrador, fechas de creación/expiración, estado y contacto (RDAP y, si el TLD no tiene RDAP, lectura automática de whois.com).
  - Alojamiento: direcciones IP, proveedor con logo, servidor (de hosting-checker.net), ASN, ISP y ubicación geográfica.
  - Correo: proveedor probable, registros MX, SPF y DMARC.
  - Certificados: historial SSL/TLS vía crt.sh con respaldo en Cert Spotter (número de certificados, emisor SSL actual de hosting-checker.net, último emitido, expiración y nombres vistos), inspirado en [Domain Digger](https://github.com/wotschofsky/domain-digger).
  - Subdominios: descubiertos vía Subdomain Center + HackerTarget (DNS pasivo) + certificados, verificados por DNS y ordenados con los **vigentes primero** (punto verde, badge e IP).
  - **SecurityTrails automático:** al analizar un dominio, la extensión abre en segundo plano `/list/apex_domain/<dominio>` y `/domain/<dominio>/history/a`, captura los subdominios y el **Historial de hosts**, cierra esas pestañas y lo muestra en el Resumen sin intervención (con caché de 30 minutos por dominio).
- 🗂️ **Fuentes en pestañas nuevas:** la fila de pestañas (Whois, Hosting, Subdominios, SecurityTrails, Web-Check) abre cada fuente en su propia pestaña del navegador; solo el **Resumen** se muestra dentro del panel.
- 🪟 **Ventana agrupada:** un botón abre todas las fuentes en **una sola ventana** con las pestañas agrupadas.
- 🌗 **Modo claro / oscuro:** botón en la barra superior que alterna el tema shadcn/ui y lo recuerda entre sesiones.
- 🖱️ **Clic Derecho (Menú de Contexto):** una sola opción, **Abrir panel HostHunter**.
- ⚡ **Pestañas Inteligentes:** si ya tienes el panel abierto, lo reutiliza en lugar de duplicar pestañas.

> ℹ️ **Dominios `.es`:** Red.es no publica RDAP ni WHOIS público (solo por IP autorizada), así que las fechas de alta/caducidad y el registrador no se pueden consultar automáticamente desde la extensión. El Resumen muestra el enlace directo al portal oficial `dominios.es` (con captcha). El resto de datos (IP/hosting, correo, DNS, subdominios y certificados) sí funcionan igual.

---

## 🛠️ Instalación en Chrome / Edge / Brave

Al ser una extensión personalizada, se instala en **Modo Desarrollador**:

1. **Clona o descarga este repositorio:**
   ```bash
   git clone https://github.com/danielrozocom/hosthunter.git
   ```
2. Abre tu navegador e ingresa a la sección de extensions:
   - **Chrome:** `chrome://extensions/`
   - **Brave:** `brave://extensions/`
   - **Edge:** `edge://extensions/`
3. Activa el **Modo de desarrollador** (palanca ubicada en la esquina superior derecha).
4. Haz clic en el botón **Cargar descomprimida** (*Load unpacked*).
5. Selecciona la carpeta donde descargaste este proyecto.
6. ¡Listo! El icono de **HostHunter** aparecerá en tu barra de extensiones.

---

## 📖 Modo de Uso

1. Navega a cualquier página web (por ejemplo, `https://example.com`).
2. **Clic normal en el icono:** abre el **panel HostHunter** con el **Resumen** del dominio actual ya cargado.
   - Escribe otro dominio o URL arriba y pulsa **Analizar** para cambiar de objetivo.
   - Haz clic en **Whois**, **Hosting**, **Subdominios**, **SecurityTrails** o **Web-Check** para abrir cada fuente en una pestaña nueva.
   - Usa **Ventana agrupada** para abrir todas las fuentes juntas en una sola ventana.
3. **Clic derecho en el icono:** menú desplegable para abrir el panel, la ventana agrupada o herramientas individuales.

---

## 🔄 Actualizar la extensión

### Opción rápida (script + un clic)
1. Doble clic en `actualizar.bat`: hace `git pull` desde GitHub y abre `chrome://extensions`.
2. Pulsa la flecha de recargar en la tarjeta de HostHunter (o el botón **Recargar extensión** del panel).

### ¿Autoactualización real desde GitHub?
Chrome **no** permite autoactualizar una extensión cargada como "descomprimida" (modo desarrollador). Las alternativas reales son:

- **Chrome Web Store** (incluso como "no listada"): Chrome la actualiza sola, pero la actualización pasa por revisión de Google y no sale directamente de GitHub.
- **Auto-hospedarla** con `update_url` y un `.crx` firmado: en Windows/macOS requiere políticas empresariales, así que no es viable para uso personal.

---

## 📄 Licencia

Este proyecto se distribuye bajo la licencia MIT. Siente libre de contribuir o adaptarlo a tus necesidades.
