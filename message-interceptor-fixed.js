/**
 * MESSAGE INTERCEPTOR MEJORADO - SIN BUCLES INFINITOS
 * Basado en mejores prácticas de extensiones exitosas para WhatsApp Web
 * Usa MutationObserver en lugar de preventDefault para evitar conflictos
 */

class ImprovedMessageInterceptor {
  constructor() {
    this.isInitialized = false;
    this.isProcessing = false;
    this.lastProcessedMessage = '';
    this.bypassOnce = false;
    this.bypassPrefixes = ['!', '/nofirma', '[sinfirma]'];
    this.contentObserver = null;
    this.keyListener = null;
    
    // Timeout para evitar procesar el mismo mensaje múltiples veces
    this.processingTimeout = null;
    
    this.init();
  }

  async init() {
    try {
      // Esperar a que WhatsApp esté listo
      await this.waitForWhatsApp();
      
      // Configurar observador de contenido
      this.setupContentObserver();
      
      // Configurar listener de teclado para Alt+Enter
      this.setupKeyboardListener();
      
      this.isInitialized = true;
      
    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error inicializando:', error);
    }
  }

  async waitForWhatsApp() {
    return new Promise((resolve) => {
      const checkWhatsApp = () => {
        const messageInput = this.getMessageInput();
        if (messageInput) {
          resolve();
        } else {
          setTimeout(checkWhatsApp, 1000);
        }
      };
      checkWhatsApp();
    });
  }

  getMessageInput() {
    // Selectores más robustos basados en extensiones exitosas
    const selectors = [
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]',
      '[aria-label="Escribir un mensaje"]',
      '[aria-label="Escriba un mensaje"]',
      'div[contenteditable="true"][data-tab="10"]',
      'div[contenteditable="true"][data-lexical-editor="true"]'
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element && element.isContentEditable && element.offsetParent !== null) {
        return element;
      }
    }
    return null;
  }

  setupContentObserver() {
    try {
      const messageInput = this.getMessageInput();
      if (!messageInput) {
        setTimeout(() => this.setupContentObserver(), 2000);
        return;
      }


      // Observar cambios en el input de mensaje
      this.contentObserver = new MutationObserver((mutations) => {
        // Solo procesar si no estamos ya procesando
        if (this.isProcessing) return;
        
        // Verificar si hay cambios en el contenido
        for (const mutation of mutations) {
          if (mutation.type === 'childList' || mutation.type === 'characterData') {
            const currentContent = this.getMessageContent(messageInput);
            if (currentContent && currentContent !== this.lastProcessedMessage) {
              // Debounce el procesamiento
              clearTimeout(this.processingTimeout);
              this.processingTimeout = setTimeout(() => {
                this.processMessageContent(messageInput, currentContent);
              }, 100);
            }
          }
        }
      });

      // Configurar observador
      this.contentObserver.observe(messageInput, {
        childList: true,
        subtree: true,
        characterData: true
      });


    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error configurando observador:', error);
    }
  }

  setupKeyboardListener() {
    try {
      // Listener para Alt+Enter (bypass)
      this.keyListener = (event) => {
        if (event.key === 'Enter' && event.altKey) {
          this.bypassOnce = true;
          
          // Mostrar indicador visual temporal
          this.showBypassIndicator();
        }
      };

      document.addEventListener('keydown', this.keyListener, true);

    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error configurando teclado:', error);
    }
  }

  async processMessageContent(messageInput, content) {
    try {
      // Evitar procesamiento múltiple
      if (this.isProcessing || content === this.lastProcessedMessage) {
        return;
      }

      this.isProcessing = true;

      // Verificar si las firmas están habilitadas
      if (!this.isSignatureEnabled()) {
        this.isProcessing = false;
        return;
      }

      // Verificar bypass
      if (this.shouldBypass(content)) {
        const cleanedContent = this.cleanBypassContent(content);
        this.updateMessageContent(messageInput, cleanedContent);
        this.lastProcessedMessage = cleanedContent;
        this.bypassOnce = false;
        this.isProcessing = false;
        return;
      }

      // Verificar si ya tiene firma
      if (this.hasSignature(content)) {
        this.isProcessing = false;
        return;
      }

      // Procesar con firma
      const processedContent = this.applySignature(content);
      if (processedContent !== content) {
        // Mostrar información de depuración sobre la firma aplicada
        try {
          console.info('[ImprovedInterceptor] Firma aplicada', {
            original: content.substring(0, 30) + '...',
            processed: processedContent.substring(0, 30) + '...'
          });
        } catch (_) {
          /* noop */
        }
        this.updateMessageContent(messageInput, processedContent);
        this.lastProcessedMessage = processedContent;
      }

      this.isProcessing = false;

    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error procesando contenido:', error);
      this.isProcessing = false;
    }
  }

  isSignatureEnabled() {
    return window.deviceService && 
           window.deviceService.isSignatureEnabled && 
           window.deviceService.isSignatureEnabled();
  }

  shouldBypass(content) {
    if (this.bypassOnce) return true;
    return this.bypassPrefixes.some(prefix => content.trimStart().startsWith(prefix));
  }

  cleanBypassContent(content) {
    let cleaned = content;
    for (const prefix of this.bypassPrefixes) {
      if (cleaned.trimStart().startsWith(prefix)) {
        cleaned = cleaned.trimStart().substring(prefix.length).trimStart();
        break;
      }
    }
    return cleaned;
  }

  hasSignature(content) {
    // Detectar si ya tiene firma aplicada
    return /^\*[^*]+\*:/.test(content.trim());
  }

  applySignature(content) {
    try {
      if (!window.deviceService) return content;
      return window.deviceService.processMessageWithSignature(content);
    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error aplicando firma:', error);
      return content;
    }
  }

  getMessageContent(messageInput) {
    try {
      if (!messageInput) return '';
      
      // Obtener texto plano del elemento contenteditable
      const textContent = messageInput.textContent || messageInput.innerText || '';
      return textContent.trim();
      
    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error obteniendo contenido:', error);
      return '';
    }
  }

  updateMessageContent(messageInput, newContent) {
    try {
      if (!messageInput || !newContent) return;

      // Temporalmente desconectar el observador para evitar bucles
      if (this.contentObserver) {
        this.contentObserver.disconnect();
      }

      // Actualizar contenido
      messageInput.textContent = newContent;
      
      // Triggear eventos para que WhatsApp detecte el cambio
      const inputEvent = new Event('input', { bubbles: true });
      messageInput.dispatchEvent(inputEvent);

      // Mantener el cursor al final
      const range = document.createRange();
      const selection = window.getSelection();
      range.selectNodeContents(messageInput);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);

      // Reconectar observador después de un breve delay
      setTimeout(() => {
        if (this.contentObserver && messageInput) {
          this.contentObserver.observe(messageInput, {
            childList: true,
            subtree: true,
            characterData: true
          });
        }
      }, 200);

    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error actualizando contenido:', error);
    }
  }

  showBypassIndicator() {
    try {
      const indicator = document.createElement('div');
      indicator.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(255, 0, 0, 0.9);
        color: white;
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        z-index: 10001;
        pointer-events: none;
      `;
      indicator.textContent = '🚫 Bypass: Enviando sin firma';
      
      document.body.appendChild(indicator);
      
      setTimeout(() => {
        if (indicator.parentElement) {
          indicator.remove();
        }
      }, 1500);
      
    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error mostrando indicador:', error);
    }
  }

  destroy() {
    try {
      
      if (this.contentObserver) {
        this.contentObserver.disconnect();
        this.contentObserver = null;
      }
      
      if (this.keyListener) {
        document.removeEventListener('keydown', this.keyListener, true);
        this.keyListener = null;
      }
      
      clearTimeout(this.processingTimeout);
      this.isInitialized = false;
      
      
    } catch (error) {
      console.error('[ImprovedInterceptor] ❌ Error limpiando:', error);
    }
  }
}

// Función para reemplazar el interceptor existente
window.replaceMessageInterceptor = function() {
  try {
    
    // Destruir interceptor antiguo si existe
    if (window.messageInterceptor && typeof window.messageInterceptor.destroy === 'function') {
      window.messageInterceptor.destroy();
    }
    
    // Crear nuevo interceptor mejorado
    window.messageInterceptor = new ImprovedMessageInterceptor();
    
    return true;
    
  } catch (error) {
    console.error('[ImprovedInterceptor] ❌ Error reemplazando interceptor:', error);
    return false;
  }
};

// Auto-inicializar después de un delay para asegurar que todo esté listo
setTimeout(() => {
  if (window.location.hostname === 'web.whatsapp.com') {
    window.replaceMessageInterceptor();
  }
}, 3000);

