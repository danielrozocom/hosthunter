# 🎯 HostHunter

**HostHunter** es una extensión de Chrome rápida e intuitiva diseñada para auditores web, analistas de infraestructura y profesionales de ciberseguridad/OSINT. Con un solo clic, inspecciona dominios y recopila información clave sobre registro, hosting, subdominios y análisis de seguridad.

---

## 🚀 Características

- 🖱️ **Clic Izquierdo (Auditoría Instantánea):** Con un solo clic en el icono de la extensión mientras visitas cualquier sitio web, HostHunter abrirá automáticamente en segundo plano:
  - 🔍 **Whois:** Datos del registrador y dominio ([Whois.com](https://www.whois.com)).
  - 🌐 **Hosting:** Proveedor de alojamiento web ([Hosting-Checker](https://hosting-checker.net)).
  - 📡 **Subdominios:** Búsqueda y descubrimiento de subdominios ([Digger.tools](https://digger.tools)).
  - 🛡️ **SecurityTrails:** Búsqueda por dominio raíz / apex domain ([SecurityTrails](https://securitytrails.com)).
- 🖱️ **Clic Derecho (Menú de Contexto):**
  - Realiza un análisis profundo con **Web-Check** ([web-check.xyz](https://web-check.xyz)).
  - Accede individualmente a cualquiera de las herramientas de consulta.
- ⚡ **Pestañas Inteligentes:** Si ya tienes una pestaña abierta con la herramienta de consulta, la reutiliza en lugar de llenar tu navegador de pestañas duplicadas.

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
2. **Clic normal en el icono:** Abre automáticamente las pestañas de **Whois**, **Hosting**, **Subdominios (Digger)** y **SecurityTrails** en segundo plano para el dominio actual.
3. **Clic derecho en el icono:** Muestra un menú desplegable para abrir herramientas individuales o realizar el análisis con **Web-Check**.

---

## 📄 Licencia

Este proyecto se distribuye bajo la licencia MIT. Siente libre de contribuir o adaptarlo a tus necesidades.
