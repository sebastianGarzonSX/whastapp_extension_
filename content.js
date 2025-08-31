/**
 * Content Script - WhatsApp Web CRM Extension
 * Se ejecuta cuando WhatsApp Web está cargado
 */

// Importar utilidades y servicios
const logger = {
  log: (message, data = null) => {
    try {
    } catch (e) {
    }
  },
  error: (message, error = null) => {
    try {
      console.error(`[WhatsApp CRM ERROR] ${message}`, error || '');
    } catch (e) {
      console.error(`[WhatsApp CRM ERROR] ${message}`);
    }
  }
};

// Helper: carga un script del paquete y verifica su disponibilidad
async function loadScriptWithCheck(relativePath, checkFn, label = 'script', timeoutMs = 5000) {
  try {
    if (typeof checkFn === 'function' && checkFn()) return true;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = chrome.runtime.getURL(relativePath);
      s.type = 'text/javascript';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`No se pudo cargar ${label}: ${relativePath}`));
      (document.head || document.documentElement).appendChild(s);
    });
    // Pequeño delay para que el script inyectado inicialice globals
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (typeof checkFn !== 'function' || checkFn()) return true;
      await new Promise(r => setTimeout(r, 100));
    }
    return true; // no bloquear si no pasa el check
  } catch (e) {
    logger.error(`Error cargando ${label}`, e);
    return false;
  }
}

class WhatsAppCRMContent {
  constructor() {
    try {
      this.isInjected = false;
      this.currentChat = null;
      this.sidebar = null;
      
      // Verificar entorno antes de inicializar
      if (typeof document === 'undefined' || !document.body) {
        logger.error('DOM no está disponible');
        return;
      }
      
      this.init();
    } catch (error) {
      logger.error('Error en constructor:', error.message || error);
    }
  }

  async init() {
    try {
      logger.log('Iniciando WhatsApp CRM Extension...');
      
      // Debug temprano del deviceService
      this.debugDeviceService();
      
      // Esperar a que WhatsApp Web esté completamente cargado
      await this.waitForWhatsAppLoad();
      
      // Inyectar sidebar
      await this.injectSidebar();
      
      // Inicializar observers
      this.initChatObserver();
      
      logger.log('Extension iniciada correctamente');
    } catch (error) {
      logger.error('Error crítico en init:', error.message || error);
      
      // Intentar un modo de emergencia muy básico
      try {
        const basicSidebar = document.createElement('div');
        basicSidebar.id = 'whatsapp-crm-sidebar';
        basicSidebar.innerHTML = '<div style="padding: 20px; background: #1e1e1e; color: white;">Error cargando CRM. Recarga la página.</div>';
        document.body.appendChild(basicSidebar);
      } catch (emergencyError) {
        logger.error('Error en modo de emergencia:', emergencyError);
      }
    }
  }

  debugDeviceService() {
    try {
      logger.log('🔍 Debug de deviceService temprano:', {
        DeviceService: typeof window.DeviceService,
        deviceService: typeof window.deviceService,
        deviceServiceExists: !!window.deviceService,
        deviceServiceInitialized: window.deviceService?.initialized
      });
      
      if (window.deviceService) {
        const device = window.deviceService.getCurrentDevice();
        logger.log('📱 Device actual:', {
          device: device,
          nickname: device?.nickname,
          signatureEnabled: device?.is_signature_enabled
        });
      }
      
      // Debug adicional del editor de mensajes
      this.debugMessageEditor();
    } catch (e) {
      logger.error('Error en debug de deviceService:', e);
    }
  }

  debugMessageEditor() {
    try {
      logger.log('🔍 Debug del editor de mensajes:');
      
      // Verificar aria-labels disponibles
      const ariaLabels = [
        '[aria-label="Escribe un mensaje"]',
        '[aria-label="Type a message"]',
        '[aria-label="Escribir un mensaje"]',
        '[aria-label="Escriba un mensaje"]'
      ];
      
      ariaLabels.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
          logger.log(`✅ Encontrado ${elements.length} elemento(s) con selector: ${selector}`);
          elements.forEach((el, index) => {
            logger.log(`  [${index}] contentEditable: ${el.isContentEditable}, visible: ${el.offsetParent !== null}`);
          });
        }
      });
      
      // Intentar obtener el editor actual
      const editor = this.getEditor();
      if (editor) {
        logger.log('✅ Editor actual encontrado:', {
          tagName: editor.tagName,
          ariaLabel: editor.getAttribute('aria-label'),
          contentEditable: editor.isContentEditable,
          textContent: editor.textContent?.substring(0, 50) || 'vacío'
        });
      } else {
        logger.log('❌ No se pudo encontrar el editor de mensajes');
      }
    } catch (e) {
      logger.error('Error en debug del editor:', e);
    }
  }

  waitForWhatsAppLoad() {
    // ARREGLO DIRECTO: Reducir delay de 15s a 3s para ser más ágil
    return new Promise((resolve) => {
      const delayMs = 3000; // 3 segundos en lugar de 15
      logger.log(`⏳ Espera de ${delayMs / 1000}s para WhatsApp (reducida de 15s)`);
      setTimeout(resolve, delayMs);
    });
  }

  async injectSidebar() {
    if (this.isInjected) return;

    try {
      // Cargar el HTML real del sidebar
      const response = await fetch(chrome.runtime.getURL('sidebar.html'));
      const sidebarHTML = await response.text();

      // Crear contenedor del sidebar
      const sidebarContainer = document.createElement('div');
      sidebarContainer.id = 'whatsapp-crm-sidebar';
      sidebarContainer.className = 'wa-crm-sidebar';
      sidebarContainer.innerHTML = sidebarHTML;

      // Insertar el sidebar en el body
      document.body.appendChild(sidebarContainer);

      this.sidebar = sidebarContainer;
      this.isInjected = true;

      // Integración visual con WhatsApp Web (ajustar layout si es necesario)
      this.integrateWithWhatsApp(sidebarContainer);

      // Inyectar la top bar (visual)
      await this.injectTopBar();

      // Cargar scripts auxiliares para etiquetas
      await this.loadAuxiliaryScripts();

      // Inicializar la lógica del CRM tras inyectar el HTML
      // Esperar un poco para que el script del sidebar se cargue
      setTimeout(() => {
        if (typeof window.initWhatsAppCRM === 'function') {
          logger.log('🚀 Inicializando WhatsApp CRM...');
          window.initWhatsAppCRM();
        } else {
          logger.error('❌ Función initWhatsAppCRM no encontrada');
        }
      }, 500);
    } catch (error) {
      logger.error('Error inyectando sidebar:', error);
      // Modo de emergencia
      try {
        const basicSidebar = document.createElement('div');
        basicSidebar.id = 'whatsapp-crm-sidebar';
        basicSidebar.innerHTML = '<div style="padding: 20px; background: #1e1e1e; color: white;">Error cargando CRM. Recarga la página.</div>';
        document.body.appendChild(basicSidebar);
      } catch (emergencyError) {
        logger.error('Error en modo de emergencia:', emergencyError);
      }
    }
  }

  async injectTopBar() {
    try {
      logger.log('🏷️ Inyectando top bar de filtros...');
      
      // El topbar se inyectará automáticamente desde topbar.js
      // Solo necesitamos asegurarnos de que esté disponible
      logger.log('✅ Top bar preparada para inyección automática');
    } catch (error) {
      logger.error('Error inyectando top bar:', error);
    }
  }

  async loadAuxiliaryScripts() {
    try {
      logger.log('📦 Verificando scripts auxiliares...');
      
      // El bridge de etiquetas ahora se carga automáticamente via manifest.json
      // en el contexto MAIN para evitar problemas de CSP
      
      // Verificar que el bridge esté disponible
      let attempts = 0;
      while (attempts < 10 && !window.SimpleLabelsBridge) {
        await new Promise(resolve => setTimeout(resolve, 500));
        attempts++;
      }
      
      if (window.SimpleLabelsBridge) {
        logger.log('✅ Bridge de etiquetas disponible');
      } else {
        logger.warn('⚠️ Bridge de etiquetas no se detectó, puede que aún esté cargando');
      }
      
      logger.log('✅ Scripts auxiliares verificados');
      
    } catch (error) {
      logger.error('Error verificando scripts auxiliares:', error);
    }
  }

  setupTopBarIntegration() {
    // TODO: Implementar nueva integración de top bar
    logger.log('Top bar preparada para nueva implementación');
  }

  integrateWithWhatsApp(sidebarContainer) {
    try {
      logger.log('🚀 Integrando sidebar (método simplificado)...');
      
      // Verificar elementos básicos
      const body = document.body;
      if (!body || !sidebarContainer) {
        logger.error('❌ Elementos básicos no encontrados');
        return;
      }
      
      // Diagnosticar estructura del DOM para debugging
      this.diagnoseDOMStructure();
      
      // Método simplificado: siempre usar overlay con integración visual
      logger.log('📌 Usando método overlay integrado...');
      
      // Agregar estilos para que parezca integrado
      sidebarContainer.style.cssText = `
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 380px !important;
        height: 100vh !important;
        z-index: 999999 !important;
        background: var(--background-color, #0b1426) !important;
        border-right: 1px solid var(--border-color, #2a3441) !important;
        box-shadow: 2px 0 8px rgba(0, 0, 0, 0.1) !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
      `;
      
      // Agregar al body
      body.appendChild(sidebarContainer);
      
      // Ajustar WhatsApp Web para que se desplace a la derecha y tenga espacio para el topbar
      const whatsappApp = document.getElementById('app');
      if (whatsappApp) {
        whatsappApp.style.cssText = `
          margin-left: 380px !important;
          margin-top: 48px !important;
          width: calc(100vw - 380px) !important;
          transition: margin-left 0.3s ease, margin-top 0.3s ease !important;
        `;
        logger.log('📱 WhatsApp Web ajustado para sidebar y topbar');
      }
      
      // Verificar que el sidebar es visible
      setTimeout(() => {
        const sidebar = document.getElementById('whatsapp-crm-sidebar');
        if (sidebar && sidebar.offsetWidth > 0) {
          logger.log('✅ Sidebar visible y funcionando');
        } else {
          logger.error('❌ Sidebar no es visible');
        }
      }, 500);
      
    } catch (error) {
      logger.error('❌ Error en integración simplificada:', error.message || error);
    }
  }

  fallbackToOverlay(sidebarContainer) {
    try {
      logger.log('🔄 Activando modo fallback (overlay)...');
      
      // Verificar que tenemos elementos válidos
      if (!sidebarContainer) {
        logger.error('❌ No se puede activar fallback: sidebarContainer es null');
        return;
      }
      
      const body = document.body;
      if (!body) {
        logger.error('❌ No se puede activar fallback: body es null');
        return;
      }
      
      // Remover clase de integración de manera segura
      try {
        body.classList.remove('whatsapp-crm-active');
      } catch (e) {
        logger.error('Error removiendo clase:', e);
      }
      
      // Verificar si el sidebar ya está en el DOM
      const existingSidebar = document.getElementById('whatsapp-crm-sidebar');
      if (existingSidebar && existingSidebar !== sidebarContainer) {
        logger.log('Removiendo sidebar existente...');
        try {
          existingSidebar.remove();
        } catch (e) {
          logger.error('Error removiendo sidebar existente:', e);
        }
      }
      
      // Agregar estilos de overlay de manera segura
      try {
        sidebarContainer.style.cssText = `
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          z-index: 999999 !important;
          width: 380px !important;
          height: 100vh !important;
        `;
      } catch (e) {
        logger.error('Error aplicando estilos:', e);
      }
      
      // Agregar al body de manera segura
      try {
        if (!sidebarContainer.parentNode) {
          body.appendChild(sidebarContainer);
          logger.log('✅ Sidebar agregado como overlay');
        } else {
          logger.log('✅ Sidebar ya está en el DOM');
        }
      } catch (e) {
        logger.error('Error agregando sidebar al body:', e);
        return;
      }
      
      logger.log('✅ Modo fallback activado correctamente');
      
    } catch (fallbackError) {
      logger.error('❌ Error crítico en fallback:', fallbackError.message || fallbackError);
    }
  }

  diagnoseDOMStructure() {
    try {
      const app = document.getElementById('app');
      if (app) {
        logger.log('📋 Diagnóstico DOM:');
        logger.log('- App encontrado:', app.tagName);
        logger.log('- Parent de app:', app.parentNode?.tagName || 'null');
        logger.log('- App está en body:', app.parentNode === document.body);
        logger.log('- Hijos de body:', Array.from(document.body.children).map(el => el.tagName).join(', '));
        
        // Mostrar la ruta desde app hasta body
        let current = app;
        const path = [];
        while (current && current !== document.body) {
          path.push(current.tagName + (current.id ? '#' + current.id : '') + (current.className ? '.' + current.className.split(' ')[0] : ''));
          current = current.parentNode;
        }
        logger.log('- Ruta desde app a body:', path.join(' → '));
      } else {
        logger.log('❌ App no encontrado en diagnóstico');
      }
    } catch (error) {
      logger.error('Error en diagnóstico:', error);
    }
  }

  async initSidebar() {
    try {
      logger.log('Iniciando inicialización de sidebar...');
      
      // Verificar que el contenedor del sidebar existe
      const sidebarContainer = document.getElementById('whatsapp-crm-sidebar');
      if (!sidebarContainer) {
        throw new Error('Contenedor del sidebar no encontrado');
      }

      // El sidebar-no-modules.js ya se ejecuta automáticamente
      // Solo necesitamos esperar un poco para que se inicialice
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      logger.log('Sidebar inicializado correctamente');

    } catch (error) {
      logger.error('Error en initSidebar:', error);
    }
  }

  // TODO: Implementar nuevo servicio de etiquetas cuando sea necesario

  // TODO: Implementar nueva funcionalidad de bridge cuando sea necesario

  initChatObserver() {
    // Observer para detectar cambios de chat
    const chatObserver = new MutationObserver((mutations) => {
      this.handleChatChange();
    });

    // Observar cambios en el área de conversación
    const conversationArea = document.querySelector('[data-testid="conversation-panel-body"]') ||
                           document.querySelector('div[role="main"]');
    
    if (conversationArea) {
      chatObserver.observe(conversationArea, {
        childList: true,
        subtree: true
      });
    }
  }

  handleChatChange() {
    // Detectar chat actual
    const chatHeader = document.querySelector('[data-testid="conversation-header"]') ||
                      document.querySelector('header');
    
    if (chatHeader) {
      const chatName = this.extractChatName(chatHeader);
      
      if (chatName && chatName !== this.currentChat) {
        this.currentChat = chatName;
        logger.log('Chat cambiado a:', chatName);
        
        // Notificar cambio de chat al sidebar
        window.dispatchEvent(new CustomEvent('chatChanged', {
          detail: { chatName: chatName }
        }));
      }
    }
  }

  extractChatName(headerElement) {
    // Múltiples selectores para obtener el nombre del chat
    const selectors = [
      '[data-testid="conversation-info-header-chat-title"]',
      'span[title]',
      'span[data-testid="contact-info-header-name"]',
      'h1',
      '.copyable-text'
    ];

    for (const selector of selectors) {
      const element = headerElement.querySelector(selector);
      if (element && element.textContent.trim()) {
        return element.textContent.trim();
      }
    }

    return null;
  }
}

// Función de debugging
function debugExtension() {
  
  // Probar click en dashboard manualmente
  const dashboardNav = document.querySelector('[data-section="dashboard"]');
  if (dashboardNav) {
  }
}

// Hacer disponible la función de debug globalmente
window.debugWhatsAppCRM = debugExtension;

// Listener para mensajes del popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  try {
    logger.log('Mensaje recibido del popup:', message);
    
    if (message.action === 'openSidebar') {
      // Mostrar el sidebar si está oculto
      const sidebar = document.getElementById('whatsapp-crm-sidebar');
      if (sidebar) {
        sidebar.style.display = 'block';
        
        // Ajustar WhatsApp Web
        const whatsappApp = document.getElementById('app');
        if (whatsappApp) {
          whatsappApp.style.marginLeft = '380px';
          whatsappApp.style.marginTop = '48px';
          whatsappApp.style.width = 'calc(100vw - 380px)';
        }
        
        logger.log('Sidebar abierto desde popup');
        sendResponse({success: true, message: 'Sidebar abierto'});
      } else {
        logger.error('Sidebar no encontrado');
        sendResponse({success: false, message: 'Sidebar no encontrado'});
      }
    }
    
    return true; // Mantener el canal abierto para respuesta asíncrona
  } catch (error) {
    logger.error('Error procesando mensaje del popup:', error);
    sendResponse({success: false, error: error.message});
  }
});

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new WhatsAppCRMContent();
    // Ejecutar debug después de 5 segundos
    setTimeout(debugExtension, 5000);
  });
} else {
  new WhatsAppCRMContent();
  // Ejecutar debug después de 5 segundos
  setTimeout(debugExtension, 5000);
}

// ===========================================
// INTERCEPTOR DE MENSAJES PARA FIRMAS
// ===========================================

class MessageInterceptor {
  constructor() {
    this.isInitialized = false;
    this.messageObserver = null;
    this.lastProcessedMessage = '';
    this.bypassOnce = false; // enviar sin firma una vez (Alt+Enter)
    this.bypassPrefixes = ['!', '/nofirma', '[sinfirma]'];
    
    // Selectores más completos para diferentes versiones de WhatsApp Web
    this.sendButtonSelector = [
      '[data-testid="compose-btn-send"]',
      '[data-testid="send"]',
      '[aria-label*="Enviar"]',
      'button[aria-label*="Enviar"]',
      '[aria-label*="Send"]',
      'button[aria-label*="Send"]',
      '[data-icon="send"]',
      'span[data-icon="send"]',
      'div[role="button"][aria-label*="Enviar"]',
      'div[role="button"][aria-label*="Send"]',
      'button[data-tab="11"]',
      'footer button[type="submit"]',
      'footer button:last-child'
    ].join(', ');
    
    // Selectores para el input de mensaje más robustos, priorizando aria-label
    this.messageInputSelector = [
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]',
      '[aria-label="Escribir un mensaje"]',
      '[aria-label="Escriba un mensaje"]',
      '[aria-label="Escribe un mensaje"] div[contenteditable="true"]',
      '[aria-label="Type a message"] div[contenteditable="true"]',
      '[data-testid="conversation-compose-box-input"] div[contenteditable="true"]',
      '[data-testid="conversation-compose-box-input"]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"][data-tab]',
      'footer div[contenteditable="true"]',
      'div[contenteditable="true"][data-lexical-editor]',
      'div[contenteditable="true"][spellcheck="true"]'
    ].join(', ');
    
    this.init();
  }

  // Resuelve el editor real de WhatsApp (contenteditable) usando aria-label "Escribe un mensaje"
  getEditor() {
    // Primero buscar por aria-label específico de WhatsApp
    const ariaLabelCandidates = [
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]',
      '[aria-label="Escribir un mensaje"]',
      '[aria-label="Escriba un mensaje"]'
    ];
    
    for (const selector of ariaLabelCandidates) {
      const elements = document.querySelectorAll(selector);
      for (const el of elements) {
        if (el && el.isContentEditable && el.offsetParent !== null) {
          return el;
        }
      }
    }
    
    // Fallback: buscar el div contenteditable dentro del contenedor con aria-label
    const containerSelectors = [
      '[aria-label="Escribe un mensaje"] div[contenteditable="true"]',
      '[aria-label="Type a message"] div[contenteditable="true"]',
      '[aria-label="Escribir un mensaje"] div[contenteditable="true"]',
      '[aria-label="Escriba un mensaje"] div[contenteditable="true"]'
    ];
    
    for (const selector of containerSelectors) {
      const element = document.querySelector(selector);
      if (element && element.isContentEditable && element.offsetParent !== null) {
        return element;
      }
    }
    
    // Último fallback: selectores tradicionales si aria-label no funciona
    const fallbackCandidates = [
      '[data-testid="conversation-compose-box-input"] div[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"][data-lexical-editor]',
      'footer div[contenteditable="true"]',
      'div[contenteditable="true"][spellcheck="true"]'
    ];
    
    for (const sel of fallbackCandidates) {
      const elements = document.querySelectorAll(sel);
      for (const el of elements) {
        if (el && el.isContentEditable && el.offsetParent !== null) {
          // Verificar que es el editor activo (visible y puede recibir foco)
          try {
            const computedStyle = window.getComputedStyle(el);
            if (computedStyle.display !== 'none' && computedStyle.visibility !== 'hidden') {
              return el;
            }
          } catch (e) {
            // Si hay error obteniendo estilos, asumir que es válido
            return el;
          }
        }
      }
    }
    
    return null;
  }

  // Encuentra un botón de envío visible si existe
  getSendButton() {
    const selectors = this.sendButtonSelector.split(',');
    for (const raw of selectors) {
      const sel = raw.trim();
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) return el;
    }
    return null;
  }

  async init() {
    try {
      
      // Esperar a que WhatsApp esté completamente cargado
      await this.waitForWhatsApp();
      
      // Configurar interceptores
      this.setupSendButtonInterceptor();
      this.setupKeyboardInterceptor();
      
      this.isInitialized = true;
      
    } catch (error) {
      console.error('[MessageInterceptor] Error iniciando interceptor de mensajes:', error);
    }
  }

  async waitForWPP() {
    return new Promise((resolve) => {
      let attempts = 0;
      const maxAttempts = 30; // 30 segundos
      
      const checkWPP = () => {
        attempts++;
        
        if (window.WPP && window.WPP.chat && window.WPP.chat.sendTextMessage) {
          logger.log('✅ API WPP encontrada y lista');
          resolve(true);
          return;
        }
        
        if (attempts >= maxAttempts) {
          logger.warn('⚠️ API WPP no encontrada después de 30s, continuando sin ella');
          resolve(false);
          return;
        }
        
        setTimeout(checkWPP, 1000);
      };
      
      checkWPP();
    });
  }

  async waitForWhatsApp() {
    return new Promise((resolve) => {
      const checkWhatsApp = () => {
  const messageInput = this.getEditor();
  // El botón puede no existir hasta que haya texto; no bloquear por esto
  if (messageInput) {
          resolve();
        } else {
          setTimeout(checkWhatsApp, 1000);
        }
      };
      
      checkWhatsApp();
    });
  }

  setupSendButtonInterceptor() {
    try {
      // Usar delegación de eventos para capturar clicks en botones de envío
      document.addEventListener('click', async (event) => {
        const sendButton = event.target.closest(this.sendButtonSelector);
        if (!sendButton) return;
        
        logger.log('📤 Interceptado click en botón enviar');
        await this.interceptMessage(event);
      }, true);
      
      logger.log('✅ Interceptor de botón de envío configurado');
    } catch (error) {
      logger.error('Error configurando interceptor de botón:', error);
    }
  }

  setupKeyboardInterceptor() {
    try {
      // Interceptar Enter para enviar mensajes
      document.addEventListener('keydown', async (event) => {
        if (event.key === 'Enter' && !event.shiftKey) {
          // Alt+Enter -> enviar sin firma
          if (event.altKey) {
            this.bypassOnce = true;
          }
          const target = event.target;
          const isEditor = target && (target.isContentEditable || target.closest('[contenteditable="true"]'));
          const messageInput = isEditor ? target.closest('[contenteditable="true"]') : this.getEditor();
          if (!messageInput) return;
          
          // Verificar que hay contenido para enviar
          const content = this.getMessageContent(messageInput);
          if (!content.trim()) return;
          
          logger.log('📤 Interceptado Enter para enviar mensaje');
          await this.interceptMessage(event);
        }
      }, true);
      
      logger.log('✅ Interceptor de teclado configurado');
    } catch (error) {
      logger.error('Error configurando interceptor de teclado:', error);
    }
  }

  async interceptMessage(event) {
    try {
      // Verificar que deviceService esté disponible y las firmas estén habilitadas
      if (!window.deviceService || !window.deviceService.isSignatureEnabled()) {
        return; // No hacer nada si las firmas están deshabilitadas
      }

      const messageInput = this.getEditor();
      if (!messageInput) {
        return;
      }

      const originalContent = this.getMessageContent(messageInput);
      if (!originalContent.trim()) {
        return;
      }

      // Evitar procesar el mismo mensaje múltiples veces (anti-ciclo)
      if (originalContent === this.lastProcessedMessage) {
        // Limpiar la referencia después de un tiempo para permitir reintento
        setTimeout(() => {
          if (this.lastProcessedMessage === originalContent) {
            this.lastProcessedMessage = '';
          }
        }, 3000);
        return;
      }

      // Verificar si ya tiene firma aplicada (empieza con *Nombre*:)
      if (originalContent.match(/^\*[^*]+\*:/)) {
        return;
      }

      // Detección de bypass (enviar sin firma): Alt+Enter o prefijos
      const hasBypassPrefix = this.bypassPrefixes.some(p => originalContent.trimStart().startsWith(p));
      if (this.bypassOnce || hasBypassPrefix) {
        const cleaned = hasBypassPrefix
          ? originalContent.trimStart()
              .replace(/^!\s?/, '')
              .replace(/^\/nofirma\s?/, '')
              .replace(/^\[sinfirma\]\s?/, '')
          : originalContent;

        
        // Solo prevenir si no estamos en modo bypass
        if (!this.bypassOnce) {
          event.preventDefault();
          event.stopPropagation();
        }
        
        this.lastProcessedMessage = cleaned;
        this.setMessageContent(messageInput, cleaned);
        this.logMessage(cleaned, cleaned);
        this.bypassOnce = false;
        
        // Si prevenimos el evento, intentar envío manual
        if (event.defaultPrevented) {
          try { await this.waitForSendReady(1000); } catch(_) {}
          setTimeout(() => this.sendModifiedMessage(), 100);
        }
        return;
      }

      // Procesar mensaje con firma
      const processedContent = window.deviceService.processMessageWithSignature(originalContent);

      // Información de depuración sobre la firma aplicada
      try {
        console.info('[MessageInterceptor] Firma procesada', {
          original: originalContent.substring(0, 50),
          processed: processedContent.substring(0, 50),
          changed: processedContent !== originalContent
        });
      } catch (_) {
        /* noop */
      }
      
      // Solo proceder si el contenido cambió (se aplicó firma)
      if (processedContent !== originalContent) {
        
        // Prevenir el envío original
        event.preventDefault();
        event.stopPropagation();
        
        // Marcar como procesado ANTES de cambiar el contenido
        this.lastProcessedMessage = processedContent;
        
        // Actualizar el contenido del input
        this.setMessageContent(messageInput, processedContent);
        
        // Registrar el mensaje en localStorage
        this.logMessage(originalContent, processedContent);
        
        // Esperar a que WhatsApp detecte el contenido
        try {
          await this.waitForSendReady(1500);
        } catch (_) {}
        
        // Enviar el mensaje modificado con un delay más corto
        setTimeout(() => {
          this.sendModifiedMessage();
        }, 50);
      } else {
      }

    } catch (error) {
      console.error('[MessageInterceptor] Error interceptando mensaje:', error);
      // Limpiar estado en caso de error para evitar ciclos
      setTimeout(() => {
        this.lastProcessedMessage = '';
      }, 1000);
    }
  }

  // Espera a que el botón de envío esté visible o que WA procese el cambio
  async waitForSendReady(timeoutMs = 1500) {
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const tick = () => {
        const btn = this.getSendButton();
        if (btn && !btn.disabled) {
          return resolve(true);
        }
        if (Date.now() - started >= timeoutMs) {
          return resolve(false);
        }
        setTimeout(tick, 50);
      };
      tick();
    });
  }

  getMessageContent(messageInput) {
    try {
      if (!messageInput) return '';
      
      // WhatsApp usa un div contenteditable
      if (messageInput.contentEditable === 'true') {
        return messageInput.innerText || messageInput.textContent || '';
      }
      
      // Fallback para inputs normales
      return messageInput.value || '';
    } catch (error) {
      console.error('[MessageInterceptor] Error obteniendo contenido del mensaje:', error);
      return '';
    }
  }

  setMessageContent(messageInput, content) {
    try {
      if (!messageInput || !content) return;
      
      
      // Para divs contenteditable (WhatsApp Web)
      if (messageInput.contentEditable === 'true') {
        // Foco en el editor
        messageInput.focus();

        // Limpiar contenido existente
        messageInput.innerHTML = '';
        
        // Crear nodo de texto
        const textNode = document.createTextNode(content);
        messageInput.appendChild(textNode);

        // Colocar el cursor al final
        try {
          const range = document.createRange();
          const selection = window.getSelection();
          range.selectNodeContents(messageInput);
          range.collapse(false);
          selection.removeAllRanges();
          selection.addRange(range);
        } catch (_) {}

        // Disparar eventos para que WhatsApp detecte el cambio
        const events = [
          'beforeinput',
          'input',
          'change',
          'keyup',
          'compositionend'
        ];

        events.forEach(eventName => {
          try {
            let event;
            if (eventName === 'beforeinput' || eventName === 'input') {
              event = new InputEvent(eventName, { 
                bubbles: true, 
                cancelable: true, 
                inputType: 'insertText', 
                data: content 
              });
            } else {
              event = new Event(eventName, { bubbles: true });
            }
            messageInput.dispatchEvent(event);
          } catch (e) {
            // Fallback para navegadores que no soportan InputEvent
            try {
              const event = new Event(eventName, { bubbles: true });
              messageInput.dispatchEvent(event);
            } catch (_) {}
          }
        });

        // Disparar evento especial para Lexical/React (que usa WhatsApp)
        try {
          const reactEvent = new Event('input', { bubbles: true });
          reactEvent.inputType = 'insertText';
          reactEvent.data = content;
          messageInput.dispatchEvent(reactEvent);
        } catch (_) {}

      } else {
        // Fallback para inputs normales
        messageInput.value = content;
        messageInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      
    } catch (error) {
      console.error('[MessageInterceptor] Error estableciendo contenido del mensaje:', error);
    }
  }

  async sendModifiedMessage() {
    try {
      const messageInput = this.getEditor();
      if (!messageInput) {
        console.error('[MessageInterceptor] No se encontró el input del mensaje');
        this.cleanupAfterSend();
        return;
      }


      // Asegurar que el input tiene foco
      messageInput.focus();
      
      // Verificar que el contenido sigue ahí
      const currentContent = this.getMessageContent(messageInput);
      if (!currentContent.trim()) {
        this.cleanupAfterSend();
        return;
      }
      
      // Intentar múltiples métodos de envío en secuencia
      let sentSuccessfully = false;
      
      // Método 1: Simular Enter (más compatible)
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true,
        composed: true
      });
      
      messageInput.dispatchEvent(enterEvent);
      
      // Verificar si funcionó
      await new Promise(resolve => setTimeout(resolve, 300));
      const afterEnter = this.getMessageContent(messageInput);
      if (!afterEnter.trim()) {
        sentSuccessfully = true;
        this.cleanupAfterSend();
        return;
      }
      
      // Método 2: Intentar con el botón si Enter no funcionó
      if (!sentSuccessfully) {
        const sendButton = this.getSendButton();
        if (sendButton) {
          // Múltiples tipos de click
          sendButton.click();
          
          // También eventos mouse para mayor compatibilidad
          const clickEvent = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window,
            button: 0
          });
          sendButton.dispatchEvent(clickEvent);
          
          // Verificar si funcionó
          await new Promise(resolve => setTimeout(resolve, 400));
          const afterClick = this.getMessageContent(messageInput);
          if (!afterClick.trim()) {
            sentSuccessfully = true;
            this.cleanupAfterSend();
            return;
          }
        }
      }
      
      // Método 3: Enter más agresivo si los anteriores fallaron
      if (!sentSuccessfully) {
        
        // Disparar múltiples eventos Enter
        const events = ['keydown', 'keypress', 'keyup'];
        events.forEach(eventType => {
          const evt = new KeyboardEvent(eventType, {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
          });
          messageInput.dispatchEvent(evt);
        });
        
        // Verificar después de un momento más largo
        await new Promise(resolve => setTimeout(resolve, 600));
        const afterAggressiveEnter = this.getMessageContent(messageInput);
        if (!afterAggressiveEnter.trim()) {
          sentSuccessfully = true;
          this.cleanupAfterSend();
          return;
        }
      }
      
      // Si ningún método funcionó
      if (!sentSuccessfully) {
        this.cleanupAfterSend();
      }
      
    } catch (error) {
      console.error('[MessageInterceptor] Error enviando mensaje:', error);
      this.cleanupAfterSend();
    }
  }

  tryButtonSend() {
    try {
      const sendButton = this.getSendButton();
      if (sendButton) {
        
        // Hacer click múltiple para mayor compatibilidad
        sendButton.click();
        
        // También disparar eventos mouse por si el click simple no funciona
        const events = [
          new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
          new MouseEvent('mouseup', { bubbles: true, cancelable: true }),
          new MouseEvent('click', { bubbles: true, cancelable: true })
        ];
        
        events.forEach(event => {
          try {
            sendButton.dispatchEvent(event);
          } catch (e) {
          }
        });
        
        // Verificar si se envió
        setTimeout(() => {
          const messageInput = this.getEditor();
          const currentContent = this.getMessageContent(messageInput);
          if (!currentContent.trim()) {
            this.cleanupAfterSend();
          } else {
            this.cleanupAfterSend();
          }
        }, 500);
        
      } else {
        this.cleanupAfterSend();
      }
    } catch (error) {
      console.error('[MessageInterceptor] Error con botón de envío:', error);
      this.cleanupAfterSend();
    }
  }  attemptButtonClick(sendButton) {
    // Estrategia 2: Click con múltiples tipos de eventos
    const events = [
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
      new MouseEvent('mouseup', { bubbles: true, cancelable: true }),
      new MouseEvent('click', { bubbles: true, cancelable: true })
    ];
    
    events.forEach(event => {
      sendButton.dispatchEvent(event);
    });
    
    // Verificar después de un momento
    setTimeout(() => {
      const messageInput = document.querySelector(this.messageInputSelector);
      const currentContent = this.getMessageContent(messageInput);
      
      if (!currentContent.trim()) {
        logger.log('✅ Mensaje enviado con click');
        this.cleanupAfterSend();
      } else {
        logger.error('❌ No se pudo enviar el mensaje');
        // Intentar limpiar el estado para permitir reintento manual
        this.cleanupAfterSend();
      }
    }, 200);
  }

  // Tercera estrategia: simular Enter con beforeinput/input "insertLineBreak"
  attemptInsertLineBreak(messageInput) {
    try {
      messageInput.focus();
      let ok = false;
      try {
        const before = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertLineBreak', data: '\n' });
        ok = messageInput.dispatchEvent(before);
      } catch(_) {}
      try {
        const input = new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertLineBreak', data: '\n' });
        ok = messageInput.dispatchEvent(input) || ok;
      } catch(_) {
        messageInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      messageInput.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      return true;
    } catch (e) {
      return false;
    }
  }

  cleanupAfterSend() {
    // Limpiar referencia después del envío de forma más agresiva
    
    // Limpiar inmediatamente para evitar ciclos
    this.lastProcessedMessage = '';
    
    // También limpiar bypass
    this.bypassOnce = false;
    
    // Verificar que realmente se limpió después de un momento
    setTimeout(() => {
      if (this.lastProcessedMessage) {
        this.lastProcessedMessage = '';
      }
    }, 500);
  }

  async logMessage(originalContent, finalContent) {
    try {
      if (!window.deviceService) return;
      
      // Obtener información del chat actual
      const chatName = this.getCurrentChatName();
      const chatId = this.getCurrentChatId();
      
      // Registrar en la base de datos
      await window.deviceService.logMessage(
        chatId || chatName || 'unknown',
        originalContent,
        finalContent
      );
      
    } catch (error) {
      logger.error('Error registrando mensaje:', error);
    }
  }

  getCurrentChatName() {
    try {
      // Selectores para obtener el nombre del chat actual
      const chatNameSelectors = [
        '[data-testid="conversation-info-header-chat-title"]',
        'span[title]',
        'span[data-testid="contact-info-header-name"]',
        'h1',
        '.copyable-text'
      ];

      for (const selector of chatNameSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          return element.textContent.trim();
        }
      }

      return null;
    } catch (error) {
      logger.error('Error obteniendo nombre del chat:', error);
      return null;
    }
  }

  getCurrentChatId() {
    try {
      // Método 1: Usar API de WPP si está disponible
      if (window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.Chat && window.WPP.whatsapp.Chat.getActive) {
        const activeChat = window.WPP.whatsapp.Chat.getActive();
        if (activeChat && activeChat.id) {
          logger.log('Chat ID obtenido desde WPP.whatsapp.Chat.getActive:', activeChat.id._serialized || activeChat.id);
          return activeChat.id._serialized || activeChat.id;
        }
      }

      // Método 2: Usar Store de WPP
      if (window.Store && window.Store.Chat && window.Store.Chat.getActive) {
        const activeChat = window.Store.Chat.getActive();
        if (activeChat && activeChat.id) {
          logger.log('Chat ID obtenido desde Store.Chat.getActive:', activeChat.id._serialized || activeChat.id);
          return activeChat.id._serialized || activeChat.id;
        }
      }

      // Método 3: Extraer de la URL
      const url = window.location.href;
      const chatIdMatch = url.match(/\/chat\/([^\/]+)/);
      if (chatIdMatch) {
        logger.log('Chat ID obtenido desde URL:', chatIdMatch[1]);
        return chatIdMatch[1];
      }

      // Método 4: Buscar en elementos del DOM
      const phoneElements = document.querySelectorAll('[data-testid="chat-header"] span[title]');
      for (const el of phoneElements) {
        const phone = el.getAttribute('title');
        if (phone && phone.includes('@')) {
          logger.log('Chat ID construido desde DOM:', phone);
          return phone;
        }
      }

      logger.warn('No se pudo obtener chat ID');
      return null;
    } catch (error) {
      logger.error('Error obteniendo ID del chat:', error);
      return null;
    }
  }

  destroy() {
    try {
      if (this.messageObserver) {
        this.messageObserver.disconnect();
      }
      this.isInitialized = false;
      logger.log('🔄 Interceptor de mensajes destruido');
    } catch (error) {
      logger.error('Error destruyendo interceptor:', error);
    }
  }
}

// Inicializar interceptor cuando WhatsApp esté listo
setTimeout(() => {
  try {
    if (window.location.hostname === 'web.whatsapp.com') {
      window.messageInterceptor = new MessageInterceptor();
      logger.log('✅ Interceptor de mensajes inicializado');
      
      // Inicializar deviceService si no está inicializado
      setTimeout(async () => {
        try {
          if (window.deviceService && !window.deviceService.initialized) {
            logger.log('🔧 Inicializando deviceService automáticamente...');
            
            // Crear un usuario dummy si no hay uno
            const dummyUser = {
              id: 'local_user',
              email: 'local@device.com'
            };
            
            await window.deviceService.init(null, dummyUser);
            logger.log('✅ deviceService inicializado automáticamente');
          }
          
          if (window.deviceService) {
            const device = window.deviceService.getCurrentDevice();
            logger.log('📱 Estado del dispositivo:', {
              deviceId: device?.device_id,
              nickname: device?.nickname,
              signatureEnabled: device?.is_signature_enabled,
              signatureFormat: device?.signature_format
            });
            
            if (!device?.is_signature_enabled) {
              logger.log('⚠️ Las firmas están DESHABILITADAS. Usa setupTestSignature("TuNombre") para configurar una firma de prueba.');
            } else if (!device?.nickname) {
              logger.log('⚠️ No hay NICKNAME configurado. Usa setupTestSignature("TuNombre") para configurar una firma de prueba.');
            } else {
              logger.log('✅ Firmas configuradas correctamente:', {
                nickname: device.nickname,
                format: device.signature_format
              });
            }
          } else {
            logger.log('⚠️ deviceService no está disponible');
          }
        } catch (e) {
          logger.error('Error checking device service:', e);
        }
      }, 2000);
    }
  } catch (error) {
    logger.error('Error inicializando interceptor global:', error);
  }
}, 10000); // Esperar 10 segundos para que WhatsApp esté completamente cargado

// Función global para testear firmas manualmente desde la consola
window.testSignature = function(message = 'Hola, este es un mensaje de prueba') {
  try {
    if (!window.deviceService) {
      return;
    }
    // Obtener información del dispositivo actual y mostrarla en consola
    const device = window.deviceService.getCurrentDevice();
    try {
      console.info('[testSignature] Dispositivo', {
        nickname: device?.nickname,
        signatureEnabled: device?.is_signature_enabled,
        signatureFormat: device?.signature_format
      });
    } catch (_) {
      /* noop */
    }

    if (!device?.is_signature_enabled) {
      return;
    }

    if (!device?.nickname) {
      return;
    }

    const processed = window.deviceService.processMessageWithSignature(message);
    // Mostrar resultado en consola
    try {
      console.info('[testSignature] Resultado', {
        original: message,
        processed: processed,
        signatureApplied: message !== processed
      });
    } catch (_) {
      /* noop */
    }

    return processed;
  } catch (error) {
    console.error('Error testing signature:', error);
  }
};

// Función para configurar una firma de prueba
window.setupTestSignature = function(nickname = 'Juan', enabled = true) {
  try {
    if (!window.deviceService) {
      return;
    }
    
    
    // Configurar el deviceService con una configuración de prueba
    window.deviceService.updateDeviceConfig({
      nickname: nickname,
      isSignatureEnabled: enabled,
      signatureFormat: 'prefix',
      signatureSeparator: ': '
    });

    // Mostrar configuración aplicada en consola
    try {
      console.info('[setupTestSignature] Configuración aplicada', {
        nickname: nickname,
        enabled: enabled
      });
    } catch (_) {
      /* noop */
    }

    // Probar inmediatamente
    return window.testSignature('Este es un mensaje de prueba');
  } catch (error) {
    console.error('Error configurando firma de prueba:', error);
  }
};

// Función para debuggear el editor de mensajes
window.debugEditor = function() {
  try {
    if (!window.messageInterceptor) {
      return;
    }
    
    
    // Verificar aria-labels disponibles
    const ariaLabels = [
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]',
      '[aria-label="Escribir un mensaje"]',
      '[aria-label="Escriba un mensaje"]'
    ];
    
    ariaLabels.forEach((selector) => {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        elements.forEach((el, index) => {
          // Log details about each potential editor element for debugging.
          console.info('[debugEditor] Found editor element', {
            index,
            tagName: el.tagName,
            contentEditable: el.isContentEditable,
            visible: el.offsetParent !== null,
            ariaLabel: el.getAttribute('aria-label'),
            textContent: el.textContent?.substring(0, 30) || 'vacío'
          });
        });
      } else {
        // No elements matched this aria-label selector
        console.debug('[debugEditor] No elements found for selector', selector);
      }
    });
    
    // Intentar obtener el editor actual
    const editor = window.messageInterceptor.getEditor();
    if (editor) {
      // Log details about the current message editor for debugging
      console.info('[debugEditor] Current editor', {
        tagName: editor.tagName,
        ariaLabel: editor.getAttribute('aria-label'),
        contentEditable: editor.isContentEditable,
        textContent: editor.textContent?.substring(0, 50) || 'vacío',
        placeholder: editor.getAttribute('data-placeholder') || editor.placeholder
      });

      // Probar establecer contenido
      const originalContent = editor.textContent;
      window.messageInterceptor.setMessageContent(editor, '*Prueba*: Mensaje de prueba del debug');

      // Restaurar el contenido original después de una breve espera
      setTimeout(() => {
        window.messageInterceptor.setMessageContent(editor, originalContent);
      }, 1000);
    } else {
      // No se encontró editor
      console.debug('[debugEditor] No editor found');
    }
  } catch (error) {
    console.error('Error en debug del editor:', error);
  }
};


// Función para forzar envío manual
window.forceSend = function() {
  try {
    if (!window.messageInterceptor) {
      return;
    }
    
    
    const editor = window.messageInterceptor.getEditor();
    if (!editor) {
      return;
    }
    
    const content = window.messageInterceptor.getMessageContent(editor);
    if (!content.trim()) {
      return;
    }
    
    
    // Limpiar estado para evitar conflictos
    window.messageInterceptor.lastProcessedMessage = '';
    window.messageInterceptor.bypassOnce = false;
    
    // Intentar envío
    window.messageInterceptor.sendModifiedMessage();
    
  } catch (error) {
    console.error('Error forzando envío:', error);
  }
};

// Función para limpiar estado si hay ciclos
window.clearState = function() {
  try {
    if (!window.messageInterceptor) {
      return;
    }
    
    
    window.messageInterceptor.lastProcessedMessage = '';
    window.messageInterceptor.bypassOnce = false;
    
    
  } catch (error) {
    console.error('Error limpiando estado:', error);
  }
};

