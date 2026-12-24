# 🎯 HostHunter

**HostHunter** es una extensión de Chrome rápida e intuitiva diseñada para auditores web, analistas de infraestructura y profesionales de ciberseguridad/OSINT. Con un solo clic, inspecciona dominios y recopila información clave sobre registro, hosting, subdominios y análisis de seguridad.

---

## 🚀 Características

- 🖱️ **Clic Izquierdo (Panel Unificado):** Con un solo clic en el icono de la extensión mientras visitas cualquier sitio web, HostHunter abre **una sola página propia** con todas las fuentes reunidas:
  - 🔍 **Whois:** Datos del registrador y dominio ([Whois.com](https://www.whois.com)).
  - 🟠 **DonDominio:** Consulta Whois del registrador ([DonDominio](https://www.dondominio.com/es/whois/)); se abre en pestaña porque su sitio bloquea la incrustación, pero el resultado que consultes allí se captura y aparece en el Resumen.
  - 🌐 **Hosting:** Proveedor de alojamiento web ([Hosting-Checker](https://hosting-checker.net)).
  - 📡 **Subdominios:** Búsqueda y descubrimiento de subdominios ([Digger.tools](https://digger.tools)).
  - 🛡️ **SecurityTrails:** Búsqueda por dominio raíz / apex domain ([SecurityTrails](https://securitytrails.com)).
  - 🧪 **Web-Check:** Análisis técnico completo ([web-check.xyz](https://web-check.xyz)).
- 🧭 **Resumen centralizado:** datos clave del dominio en un solo lugar, sin salir del panel:
  - Registrador, fechas de creación/expiración, estado y contacto (RDAP y, si el TLD no tiene RDAP, lectura automática de whois.com).
  - Alojamiento: direcciones IP, proveedor, ASN, ISP y ubicación geográfica.
  - Correo: proveedor probable, registros MX, SPF y DMARC.
  - DNS: registros A, AAAA, NS y TXT.
  - Certificados: historial SSL/TLS vía crt.sh (número de certificados, emisores, último emitido, expiración y nombres/subdominios vistos), inspirado en [Domain Digger](https://github.com/wotschofsky/domain-digger).
  - DonDominio: último Whois consultado en DonDominio para ese dominio (se captura automáticamente).
- 🗂️ **Dos formas de verlo:**
  - **Una a la vez:** pestañas dentro del panel para ver cada fuente individualmente.
  - **Vista dividida:** todas las fuentes en cuadrícula al mismo tiempo.
- 🪟 **Ventana agrupada:** si alguna fuente bloquea la incrustación (X-Frame-Options), un botón abre todas las fuentes en **una sola ventana** con las pestañas agrupadas.
- 🖱️ **Clic Derecho (Menú de Contexto):**
  - Abre el panel unificado o la ventana agrupada.
  - Accede individualmente a cualquiera de las herramientas de consulta.
- ⚡ **Pestañas Inteligentes:** si ya tienes el panel abierto, lo reutiliza en lugar de duplicar pestañas.

> ⚠️ **Nota:** algunos sitios (por ejemplo SecurityTrails o Whois) pueden impedir que sus páginas se muestren incrustadas. En ese caso el panel muestra el aviso y ofrece el enlace `↗` para abrir la fuente en su propia pestaña. La **Ventana agrupada** es la alternativa cuando quieres tenerlas todas juntas sin ese problema.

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
2. **Clic normal en el icono:** abre el **panel HostHunter** con el dominio actual ya cargado.
   - Escribe otro dominio o URL arriba y pulsa **Analizar** para cambiar de objetivo.
   - Elige las fuentes que quieres ver con los botones de la barra superior.
   - Cambia entre **Una a la vez** y **Vista dividida** según lo que necesites.
   - Usa **Ventana agrupada** para abrir todas las fuentes seleccionadas en una sola ventana.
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
