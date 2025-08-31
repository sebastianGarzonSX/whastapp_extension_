/**
 * BULLETPROOF MESSAGE INTERCEPTOR - Sin bucles infinitos
 * Basado en mejores prácticas para evitar bucles infinitos en aplicaciones web
 * Usa técnicas avanzadas de throttling, debouncing y control de estado
 */

class BulletproofMessageInterceptor {
  constructor() {
    // Estados de control críticos
    this.isActive = false;
    this.isProcessing = false;
    this.isUpdatingContent = false;
    
    // Control de mensajes
    this.lastMessageHash = '';
    this.lastProcessedContent = '';
    this.processingQueue = [];
    
    // Control de bypass
    this.bypassOnce = false;
    this.bypassPrefixes = ['!', '/nofirma', '[sinfirma]'];
    
    // Referencias DOM
    this.currentInput = null;
    this.inputObserver = null;
    
    // Control de timing (anti-bucles)
    this.debounceTimeout = null;
    this.throttleTimeout = null;
    this.lastProcessTime = 0;
    this.minProcessInterval = 500; // Mínimo 500ms entre procesamientos
    
    // Control de intentos
    this.maxRetries = 3;
    this.retryCount = 0;
    
    this.init();
  }

  async init() {
    try {
      if (this.isActive) return;
      
      // Esperar que WhatsApp esté listo
      await this.waitForWhatsAppStable();
      
      // Configurar interceptor principal
      this.setupInputDetection();
      
      // Configurar bypass keyboard
      this.setupKeyboardBypass();
      
      this.isActive = true;
      
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error inicializando:', error);
      this.retryInit();
    }
  }

  async waitForWhatsAppStable() {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const maxAttempts = 30;
      
      const check = () => {
        attempts++;
        
        // Verificar que estemos en WhatsApp
        if (!window.location.hostname.includes('web.whatsapp.com')) {
          reject(new Error('No estamos en WhatsApp Web'));
          return;
        }
        
        // Buscar input de mensaje estable
        const input = this.findStableMessageInput();
        if (input) {
          resolve();
          return;
        }
        
        if (attempts >= maxAttempts) {
          reject(new Error('Timeout esperando input estable'));
          return;
        }
        
        setTimeout(check, 1000);
      };
      
      check();
    });
  }

  findStableMessageInput() {
    // Selectores más específicos y estables
    const selectors = [
      'div[contenteditable="true"][data-tab="10"]', // WhatsApp específico
      'div[contenteditable="true"][role="textbox"]',
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]'
    ];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        // Verificaciones de estabilidad
        if (this.isElementStable(element)) {
          return element;
        }
      }
    }
    return null;
  }

  isElementStable(element) {
    try {
      return element && 
             element.isContentEditable && 
             element.offsetParent !== null &&
             element.offsetWidth > 0 &&
             element.offsetHeight > 0 &&
             !element.disabled &&
             !element.readOnly;
    } catch (error) {
      return false;
    }
  }

  setupInputDetection() {
    try {
      // Usar event delegation en lugar de observadores directos
      document.addEventListener('focusin', this.handleInputFocus.bind(this), {
        passive: true,
        capture: false
      });

      document.addEventListener('input', this.handleInputChange.bind(this), {
        passive: true,
        capture: false
      });

      // Monitor de cambios menos agresivo
      this.startPeriodicCheck();
      
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error configurando detección:', error);
    }
  }

  startPeriodicCheck() {
    // Check suave cada 2 segundos para detectar cambios de input
    setInterval(() => {
      if (!this.isActive || this.isProcessing) return;
      
      const newInput = this.findStableMessageInput();
      if (newInput && newInput !== this.currentInput) {
        this.currentInput = newInput;
      }
    }, 2000);
  }

  handleInputFocus(event) {
    try {
      const element = event.target;
      if (this.isMessageInput(element)) {
        this.currentInput = element;
      }
    } catch (error) {
      // Silent fail para evitar interrumpir UX
    }
  }

  handleInputChange(event) {
    try {
      const element = event.target;
      
      // Solo procesar si es nuestro input de mensaje
      if (!this.isMessageInput(element)) return;
      
      // Control anti-bucles: evitar procesar muy seguido
      const now = Date.now();
      if (now - this.lastProcessTime < this.minProcessInterval) {
        return;
      }
      
      // Debounce para evitar procesar cada keystroke
      clearTimeout(this.debounceTimeout);
      this.debounceTimeout = setTimeout(() => {
        this.processInputChange(element);
      }, 300);
      
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error manejando input:', error);
    }
  }

  isMessageInput(element) {
    try {
      return element && 
             element.isContentEditable &&
             (element.getAttribute('aria-label')?.includes('mensaje') ||
              element.getAttribute('aria-label')?.includes('message') ||
              element.getAttribute('data-tab') === '10');
    } catch (error) {
      return false;
    }
  }

  async processInputChange(inputElement) {
    try {
      // Control de estado crítico
      if (this.isProcessing || this.isUpdatingContent) {
        return;
      }

      this.isProcessing = true;
      this.lastProcessTime = Date.now();

      const content = this.extractContent(inputElement);
      if (!content || content.trim().length === 0) {
        this.isProcessing = false;
        return;
      }

      // Anti-bucles: verificar si ya procesamos este contenido
      const contentHash = this.hashContent(content);
      if (contentHash === this.lastMessageHash) {
        this.isProcessing = false;
        return;
      }

      // Verificar si las firmas están habilitadas
      if (!this.areSignaturesEnabled()) {
        this.isProcessing = false;
        return;
      }

      // Verificar bypass
      if (this.shouldBypass(content)) {
        const cleanContent = this.cleanBypassContent(content);
        await this.safeUpdateContent(inputElement, cleanContent);
        this.bypassOnce = false;
        this.lastMessageHash = this.hashContent(cleanContent);
        this.isProcessing = false;
        return;
      }

      // Verificar si ya tiene firma
      if (this.hasSignature(content)) {
        this.lastMessageHash = contentHash;
        this.isProcessing = false;
        return;
      }

      // Procesar con firma
      const processedContent = this.applySignature(content);
      if (processedContent && processedContent !== content) {
        // Mostrar información de depuración sobre la firma aplicada
        try {
          console.info('[BulletproofInterceptor] Firma aplicada', {
            original: content.substring(0, 30) + '...',
            processed: processedContent.substring(0, 30) + '...'
          });
        } catch (_) {
          /* noop */
        }
        await this.safeUpdateContent(inputElement, processedContent);
        this.lastMessageHash = this.hashContent(processedContent);
      } else {
        this.lastMessageHash = contentHash;
      }

      this.isProcessing = false;

    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error procesando cambio:', error);
      this.isProcessing = false;
    }
  }

  extractContent(element) {
    try {
      return element.textContent || element.innerText || '';
    } catch (error) {
      return '';
    }
  }

  hashContent(content) {
    // Simple hash para detectar contenido duplicado
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 32bit integer
    }
    return hash.toString();
  }

  areSignaturesEnabled() {
    try {
      return window.deviceService && 
             window.deviceService.isSignatureEnabled && 
             window.deviceService.isSignatureEnabled();
    } catch (error) {
      return false;
    }
  }

  shouldBypass(content) {
    if (this.bypassOnce) return true;
    return this.bypassPrefixes.some(prefix => 
      content.trimStart().startsWith(prefix)
    );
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
    // Detectar patrón de firma: *Nombre*: 
    return /^\*[^*]+\*:\s/.test(content.trim());
  }

  applySignature(content) {
    try {
      if (!window.deviceService) return content;
      return window.deviceService.processMessageWithSignature(content);
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error aplicando firma:', error);
      return content;
    }
  }

  async safeUpdateContent(element, newContent) {
    try {
      // Marcar que estamos actualizando para evitar bucles
      this.isUpdatingContent = true;

      // Temporalmente desconectar listeners
      const tempListeners = this.temporarilyDisableListeners();

      // Actualizar contenido
      element.textContent = newContent;

      // Trigger eventos mínimos necesarios
      const inputEvent = new Event('input', { 
        bubbles: true, 
        cancelable: true 
      });
      element.dispatchEvent(inputEvent);

      // Mantener cursor al final
      this.setCursorToEnd(element);

      // Reconectar listeners después de un delay
      setTimeout(() => {
        this.restoreListeners(tempListeners);
        this.isUpdatingContent = false;
      }, 100);

    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error actualizando contenido:', error);
      this.isUpdatingContent = false;
    }
  }

  temporarilyDisableListeners() {
    // Retornar referencia para restaurar después
    return {
      input: true // placeholder
    };
  }

  restoreListeners(tempListeners) {
    // Restaurar listeners si es necesario
    // Por ahora no necesario con event delegation
  }

  setCursorToEnd(element) {
    try {
      const range = document.createRange();
      const selection = window.getSelection();
      range.selectNodeContents(element);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    } catch (error) {
      // Silent fail para evitar interrumpir UX
    }
  }

  setupKeyboardBypass() {
    try {
      document.addEventListener('keydown', (event) => {
        // Alt+Enter activa bypass
        if (event.key === 'Enter' && event.altKey) {
          this.bypassOnce = true;
          this.showBypassIndicator();
        }
      }, { passive: true });
      
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error configurando bypass:', error);
    }
  }

  showBypassIndicator() {
    try {
      const indicator = document.createElement('div');
      indicator.style.cssText = `
        position: fixed;
        top: 60px;
        right: 20px;
        background: rgba(255, 0, 0, 0.9);
        color: white;
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 500;
        z-index: 10000;
        pointer-events: none;
        animation: fadeInOut 2s ease-in-out;
      `;
      
      // CSS para animación
      if (!document.getElementById('bypass-indicator-styles')) {
        const styles = document.createElement('style');
        styles.id = 'bypass-indicator-styles';
        styles.textContent = `
          @keyframes fadeInOut {
            0%, 100% { opacity: 0; transform: scale(0.8); }
            20%, 80% { opacity: 1; transform: scale(1); }
          }
        `;
        document.head.appendChild(styles);
      }
      
      indicator.textContent = '🚫 Enviando sin firma';
      document.body.appendChild(indicator);
      
      setTimeout(() => {
        if (indicator.parentElement) {
          indicator.remove();
        }
      }, 2000);
      
    } catch (error) {
      // Silent fail
    }
  }

  retryInit() {
    this.retryCount++;
    if (this.retryCount < this.maxRetries) {
      setTimeout(() => this.init(), 3000);
    } else {
      console.error('[BulletproofInterceptor] ❌ Max reintentos alcanzados');
    }
  }

  destroy() {
    try {
      
      this.isActive = false;
      this.isProcessing = false;
      this.isUpdatingContent = false;
      
      clearTimeout(this.debounceTimeout);
      clearTimeout(this.throttleTimeout);
      
      if (this.inputObserver) {
        this.inputObserver.disconnect();
        this.inputObserver = null;
      }
      
      
    } catch (error) {
      console.error('[BulletproofInterceptor] ❌ Error limpiando:', error);
    }
  }
}

// Reemplazar interceptor existente
window.replaceBulletproofInterceptor = function() {
  try {
    
    // Destruir interceptor anterior
    if (window.messageInterceptor && typeof window.messageInterceptor.destroy === 'function') {
      window.messageInterceptor.destroy();
    }
    
    // Crear nuevo interceptor bulletproof
    window.messageInterceptor = new BulletproofMessageInterceptor();
    
    return true;
    
  } catch (error) {
    console.error('[BulletproofInterceptor] ❌ Error reemplazando interceptor:', error);
    return false;
  }
};

// Auto-inicializar después de que todo esté listo
setTimeout(() => {
  if (window.location.hostname === 'web.whatsapp.com') {
    window.replaceBulletproofInterceptor();
  }
}, 5000);

