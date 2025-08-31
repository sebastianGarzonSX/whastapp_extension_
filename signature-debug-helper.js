/**
 * SIGNATURE DEBUG HELPER - Utilidades para debugging y testing
 * Facilita la depuración del sistema de firmas automáticas
 */

window.SignatureDebugHelper = {
  
  /**
   * Función principal de debug - ejecutar para diagnosticar problemas
   */
  debugSignatureSystem() {
    
    const report = {
      timestamp: new Date().toISOString(),
      deviceService: this.checkDeviceService(),
      interceptor: this.checkInterceptor(),
      topbar: this.checkTopbar(),
      messageInput: this.checkMessageInput(),
      recommendations: []
    };
    
    console.table(report.deviceService);
    console.table(report.interceptor);
    console.table(report.topbar);
    console.table(report.messageInput);
    
    this.generateRecommendations(report);
    
    report.recommendations.forEach((rec, i) => {
    });
    
    return report;
  },

  /**
   * Verificar estado del DeviceService
   */
  checkDeviceService() {
    const checks = {
      'DeviceService disponible': !!window.deviceService,
      'DeviceService inicializado': window.deviceService?.initialized || false,
      'Dispositivo actual': !!window.deviceService?.currentDevice,
      'Nickname configurado': !!window.deviceService?.currentDevice?.nickname,
      'Firmas habilitadas': window.deviceService?.isSignatureEnabled?.() || false,
      'Método processMessage disponible': typeof window.deviceService?.processMessageWithSignature === 'function',
      'Nickname valor': window.deviceService?.currentDevice?.nickname || 'NO CONFIGURADO',
      'Formato firma': window.deviceService?.currentDevice?.signature_format || 'NO CONFIGURADO'
    };
    
    return checks;
  },

  /**
   * Verificar estado del MessageInterceptor
   */
  checkInterceptor() {
    const checks = {
      'MessageInterceptor disponible': !!window.messageInterceptor,
      'Interceptor inicializado': window.messageInterceptor?.isInitialized || false,
      'Tipo de interceptor': window.messageInterceptor?.constructor?.name || 'DESCONOCIDO',
      'Observer activo': !!window.messageInterceptor?.contentObserver,
      'Está procesando': window.messageInterceptor?.isProcessing || false,
      'Último mensaje procesado': window.messageInterceptor?.lastProcessedMessage || 'NINGUNO'
    };
    
    return checks;
  },

  /**
   * Verificar estado del TopBar
   */
  checkTopbar() {
    const signatureToggle = document.getElementById('signatureToggle');
    const signatureStatus = document.getElementById('signatureStatus');
    
    const checks = {
      'CRMTopbar disponible': !!window.crmTopbar,
      'Botón toggle encontrado': !!signatureToggle,
      'Status span encontrado': !!signatureStatus,
      'Estado visual del botón': signatureToggle?.classList.contains('active') ? 'ACTIVO' : 'INACTIVO',
      'Texto del status': signatureStatus?.textContent || 'NO ENCONTRADO',
      'Toggle habilitado': !signatureToggle?.disabled
    };
    
    return checks;
  },

  /**
   * Verificar input de mensaje de WhatsApp
   */
  checkMessageInput() {
    const selectors = [
      '[aria-label="Escribe un mensaje"]',
      '[aria-label="Type a message"]',
      'div[contenteditable="true"][data-lexical-editor="true"]'
    ];
    
    let foundInput = null;
    let selectorUsed = null;
    
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element && element.isContentEditable && element.offsetParent !== null) {
        foundInput = element;
        selectorUsed = selector;
        break;
      }
    }
    
    const checks = {
      'Input de mensaje encontrado': !!foundInput,
      'Selector utilizado': selectorUsed || 'NINGUNO FUNCIONÓ',
      'Es contentEditable': foundInput?.isContentEditable || false,
      'Está visible': foundInput?.offsetParent !== null,
      'Contenido actual': foundInput?.textContent?.substring(0, 50) || 'VACÍO'
    };
    
    return checks;
  },

  /**
   * Generar recomendaciones basadas en el diagnóstico
   */
  generateRecommendations(report) {
    const rec = report.recommendations;
    
    if (!report.deviceService['DeviceService disponible']) {
      rec.push('❌ CRÍTICO: DeviceService no está cargado. Verifica que services/deviceService.js esté incluido.');
    }
    
    if (!report.deviceService['Nickname configurado']) {
      rec.push('⚠️ Configura un nickname usando: window.setupTestSignature("TuNombre")');
    }
    
    if (!report.deviceService['Firmas habilitadas']) {
      rec.push('⚠️ Las firmas están deshabilitadas. Actívalas desde el topbar o sidebar.');
    }
    
    if (!report.interceptor['MessageInterceptor disponible']) {
      rec.push('❌ CRÍTICO: MessageInterceptor no está cargado. Ejecuta: window.replaceMessageInterceptor()');
    }
    
    if (!report.messageInput['Input de mensaje encontrado']) {
      rec.push('❌ CRÍTICO: No se encuentra el input de mensaje de WhatsApp. ¿Estás en web.whatsapp.com?');
    }
    
    if (report.topbar['Estado visual del botón'] !== report.deviceService['Firmas habilitadas'] ? 'ACTIVO' : 'INACTIVO') {
      rec.push('⚠️ El estado del botón no coincide con la configuración. Refresca el topbar.');
    }
    
    if (rec.length === 0) {
      rec.push('✅ ¡Sistema funcionando correctamente! Si aún hay problemas, verifica la consola.');
    }
  },

  /**
   * Función rápida para configurar firma de prueba
   */
  setupTestSignature(nickname = 'TestUser', enabled = true) {
    
    if (!window.deviceService) {
      console.error('❌ DeviceService no disponible');
      return false;
    }
    
    try {
      window.deviceService.updateDeviceConfig({
        nickname: nickname,
        isSignatureEnabled: enabled,
        signatureFormat: 'prefix',
        signatureSeparator: ': '
      });
      
      
      // Actualizar UI si está disponible
      if (window.crmTopbar && window.crmTopbar.updateSignatureButton) {
        window.crmTopbar.updateSignatureButton(enabled);
      }
      
      return true;
    } catch (error) {
      console.error('❌ Error configurando firma de prueba:', error);
      return false;
    }
  },

  /**
   * Probar el procesamiento de un mensaje
   */
  testMessageProcessing(testMessage = 'Hola, este es un mensaje de prueba') {
    
    if (!window.deviceService) {
      console.error('❌ DeviceService no disponible');
      return null;
    }
    
    const result = {
      original: testMessage,
      processed: window.deviceService.processMessageWithSignature(testMessage),
      signatureApplied: false
    };
    
    result.signatureApplied = result.original !== result.processed;
    
    return result;
  },

  /**
   * Reinicializar el interceptor mejorado
   */
  reinitializeInterceptor() {
    
    try {
      window.replaceMessageInterceptor();
      setTimeout(() => {
      }, 2000);
    } catch (error) {
      console.error('❌ Error reinicializando interceptor:', error);
    }
  },

  /**
   * Mostrar ayuda de funciones disponibles en la consola. Este método
   * imprime un resumen de los comandos útiles para depuración y pruebas.
   */
  showHelp() {
    const helpMessage = `\n🔧 [SignatureDebug] === FUNCIONES DISPONIBLES ===\n\n` +
      `📊 DIAGNÓSTICO:\n` +
      `• SignatureDebugHelper.debugSignatureSystem() - Diagnóstico completo\n` +
      `• SignatureDebugHelper.testMessageProcessing("mensaje") - Probar procesamiento\n\n` +
      `⚙️ CONFIGURACIÓN:\n` +
      `• SignatureDebugHelper.setupTestSignature("Nombre") - Configurar firma de prueba\n` +
      `• SignatureDebugHelper.reinitializeInterceptor() - Reiniciar interceptor\n\n` +
      `🔍 VERIFICACIÓN RÁPIDA:\n` +
      `• window.deviceService.isSignatureEnabled() - ¿Firmas habilitadas?\n` +
      `• window.messageInterceptor.isInitialized - ¿Interceptor listo?\n\n` +
      `🚫 BYPASS (en el chat):\n` +
      `• Alt + Enter - Enviar sin firma una vez\n` +
      `• !mensaje - Enviar sin firma con prefijo\n` +
      `• /nofirma mensaje - Enviar sin firma con comando\n\n` +
      `🆘 EN CASO DE PROBLEMAS:\n` +
      `1. Ejecuta: SignatureDebugHelper.debugSignatureSystem()\n` +
      `2. Sigue las recomendaciones mostradas\n` +
      `3. Si persiste: SignatureDebugHelper.reinitializeInterceptor()`;
    try {
      console.log(helpMessage);
    } catch (_) {
      /* noop */
    }
  }
};

// Alias para facilidad de uso
window.sdbg = window.SignatureDebugHelper;

// Auto-ejecutar ayuda al cargar
