/**
 * Device Service - Gestión LOCAL de dispositivos y firmas
 * Funciona completamente con localStorage hasta migrar a Supabase
 */

// Verificar que estamos en el contexto correcto
if (typeof window === 'undefined') {
  console.error('[DeviceService] No se puede cargar: window no disponible');
}

class DeviceService {
  constructor() {
    this.currentUser = null;
    this.currentDevice = null;
    this.deviceId = null;
    this.storagePrefix = 'wa_device_';
    this.initialized = false;
  }

  async init(supabaseClient, user) {
    try {
      this.currentUser = user;
      this.deviceId = this.generateDeviceId();
      
      // Cargar o crear configuración del dispositivo actual
      await this.loadOrCreateDeviceConfig();
      
      this.initialized = true;
      
      return this.currentDevice;
    } catch (error) {
      console.error('[DeviceService] ❌ Error en inicialización:', error);
      throw error;
    }
  }

  /**
   * Generar ID único del dispositivo basado en características del navegador
   */
  generateDeviceId() {
    try {
      // Crear un ID basado en características del navegador
      const fingerprint = [
        navigator.userAgent,
        navigator.language,
        screen.width + 'x' + screen.height,
        new Date().getTimezoneOffset(),
        'whatsapp_extension'
      ].join('|');
      
      // Crear hash simple del fingerprint
      let hash = 0;
      for (let i = 0; i < fingerprint.length; i++) {
        const char = fingerprint.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
      }
      
      return `device_${Math.abs(hash)}`.substring(0, 30);
    } catch (error) {
      console.error('[DeviceService] Error generando device ID:', error);
      // Fallback a un ID basado en timestamp
      return `device_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    }
  }

  /**
   * Cargar o crear configuración del dispositivo
   */
  async loadOrCreateDeviceConfig() {
    try {
      const storageKey = `${this.storagePrefix}${this.deviceId}`;
      const stored = localStorage.getItem(storageKey);
      
      if (stored) {
        this.currentDevice = JSON.parse(stored);
      } else {
        // Crear nueva configuración
        this.currentDevice = {
          device_id: this.deviceId,
          user_id: this.currentUser?.id || 'local_user',
          nickname: null,
          description: `Dispositivo ${this.detectPlatform()}`,
          is_signature_enabled: false,
          signature_format: 'prefix', // *Nickname*: mensaje
          custom_signature_template: null,
          signature_separator: ': ',
          platform: this.detectPlatform(),
          created_at: new Date().toISOString(),
          last_seen: new Date().toISOString()
        };
        
        this.saveDeviceConfig();
      }
      
      // Actualizar last_seen
      this.currentDevice.last_seen = new Date().toISOString();
      this.saveDeviceConfig();
      
    } catch (error) {
      console.error('[DeviceService] Error cargando configuración:', error);
      throw error;
    }
  }

  /**
   * Guardar configuración del dispositivo en localStorage
   */
  saveDeviceConfig() {
    try {
      const storageKey = `${this.storagePrefix}${this.deviceId}`;
      localStorage.setItem(storageKey, JSON.stringify(this.currentDevice));
    } catch (error) {
      console.error('[DeviceService] Error guardando configuración:', error);
    }
  }

  /**
   * Detectar plataforma del dispositivo
   */
  detectPlatform() {
    const userAgent = navigator.userAgent.toLowerCase();
    
    if (userAgent.includes('mobile') || userAgent.includes('android')) {
      return 'mobile';
    } else if (userAgent.includes('tablet') || userAgent.includes('ipad')) {
      return 'tablet';
    } else {
      return 'desktop';
    }
  }

  /**
   * Actualizar configuración del dispositivo
   */
  async updateDeviceConfig(config) {
    try {
      if (!this.currentDevice) {
        throw new Error('Dispositivo no inicializado');
      }

      // Actualizar campos proporcionados
      if (config.nickname !== undefined) {
        this.currentDevice.nickname = config.nickname;
      }
      
      if (config.description !== undefined) {
        this.currentDevice.description = config.description;
      }
      
      if (config.isSignatureEnabled !== undefined) {
        this.currentDevice.is_signature_enabled = config.isSignatureEnabled;
      }
      
      if (config.signatureFormat !== undefined) {
        this.currentDevice.signature_format = config.signatureFormat;
      }
      
      if (config.customSignatureTemplate !== undefined) {
        this.currentDevice.custom_signature_template = config.customSignatureTemplate;
      }
      
      if (config.signatureSeparator !== undefined) {
        this.currentDevice.signature_separator = config.signatureSeparator;
      }

      // Actualizar timestamp
      this.currentDevice.updated_at = new Date().toISOString();
      this.currentDevice.last_seen = new Date().toISOString();
      
      // Guardar cambios
      this.saveDeviceConfig();
      
      return this.currentDevice;
    } catch (error) {
      console.error('[DeviceService] ❌ Error actualizando configuración:', error);
      throw error;
    }
  }

  /**
   * Obtener configuración actual del dispositivo
   */
  async getCurrentDeviceConfig() {
    try {
      if (!this.currentDevice) {
        await this.loadOrCreateDeviceConfig();
      }
      return this.currentDevice;
    } catch (error) {
      console.error('[DeviceService] ❌ Error obteniendo configuración:', error);
      throw error;
    }
  }

  /**
   * Obtener todos los dispositivos del usuario (simulado localmente)
   */
  async getUserDevices() {
    try {
      // En modo local, solo tenemos el dispositivo actual
      const devices = [this.currentDevice].filter(Boolean);
      
      return devices;
    } catch (error) {
      console.error('[DeviceService] ❌ Error obteniendo dispositivos:', error);
      return [];
    }
  }

  /**
   * Procesar mensaje con firma - FUNCIONALIDAD PRINCIPAL
   */
  processMessageWithSignature(originalMessage) {
    try {
      if (!this.currentDevice || !this.currentDevice.is_signature_enabled || !this.currentDevice.nickname) {
        return originalMessage;
      }

      const { signature_format, signature_separator, custom_signature_template, nickname } = this.currentDevice;
      
      let processedMessage;
      
      switch (signature_format) {
        case 'prefix':
          // Formato: *Nickname*: mensaje
          processedMessage = `*${nickname}*${signature_separator || ': '}${originalMessage}`;
          break;
          
        case 'suffix':
          // Formato: mensaje - Nickname
          processedMessage = `${originalMessage}${signature_separator || ' - '}${nickname}`;
          break;
          
        case 'custom':
          if (custom_signature_template) {
            const signature = custom_signature_template.replace('{{nickname}}', nickname);
            processedMessage = `${originalMessage}${signature_separator || ' - '}${signature}`;
          } else {
            // Fallback al formato por defecto
            processedMessage = `*${nickname}*${signature_separator || ': '}${originalMessage}`;
          }
          break;
          
        default:
          // Formato por defecto: *Nickname*: mensaje
          processedMessage = `*${nickname}*${signature_separator || ': '}${originalMessage}`;
      }
      
      return processedMessage;
    } catch (error) {
      console.error('[DeviceService] ❌ Error procesando mensaje:', error);
      return originalMessage;
    }
  }

  /**
   * Registrar mensaje enviado (local)
   */
  async logMessage(chatId, originalContent, finalContent, messageId = null) {
    try {
      const signatureApplied = originalContent !== finalContent;
      
      // Guardar en localStorage para historial
      const logEntry = {
        id: Date.now().toString(),
        device_id: this.deviceId,
        agent_nickname: this.currentDevice?.nickname || null,
        wa_chat_id: chatId,
        wa_message_id: messageId,
        content: finalContent,
        sent_at: new Date().toISOString(),
        metadata: {
          original_content: originalContent,
          signature_applied: signatureApplied
        }
      };
      
      // Obtener logs existentes
      const logsKey = `${this.storagePrefix}message_logs`;
      const existingLogs = JSON.parse(localStorage.getItem(logsKey) || '[]');
      
      // Agregar nuevo log
      existingLogs.push(logEntry);
      
      // Mantener solo los últimos 100 mensajes
      if (existingLogs.length > 100) {
        existingLogs.splice(0, existingLogs.length - 100);
      }
      
      // Guardar
      localStorage.setItem(logsKey, JSON.stringify(existingLogs));
      
      return logEntry.id;
    } catch (error) {
      console.error('[DeviceService] ❌ Error registrando mensaje:', error);
      return null;
    }
  }

  /**
   * Verificar si las firmas están habilitadas
   */
  isSignatureEnabled() {
    return this.currentDevice?.is_signature_enabled || false;
  }

  /**
   * Obtener información del dispositivo actual
   */
  getCurrentDevice() {
    return this.currentDevice;
  }

  /**
   * Obtener ID del dispositivo actual
   */
  getDeviceId() {
    return this.deviceId;
  }

  /**
   * Validar configuración de dispositivo
   */
  validateDeviceConfig(config) {
    const errors = [];

    if (config.nickname && config.nickname.trim().length < 2) {
      errors.push('El nickname debe tener al menos 2 caracteres');
    }

    if (config.nickname && config.nickname.length > 50) {
      errors.push('El nickname no puede exceder 50 caracteres');
    }

    if (config.signatureFormat && !['suffix', 'prefix', 'custom'].includes(config.signatureFormat)) {
      errors.push('Formato de firma inválido');
    }

    if (config.customSignatureTemplate && config.customSignatureTemplate.length > 200) {
      errors.push('La plantilla personalizada no puede exceder 200 caracteres');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Obtener preview de cómo se vería un mensaje con firma
   */
  getSignaturePreview(sampleMessage = "Hola, ¿cómo te podemos ayudar?", config = null) {
    try {
      const deviceConfig = config || this.currentDevice;
      
      if (!deviceConfig?.is_signature_enabled || !deviceConfig?.nickname) {
        return sampleMessage;
      }

      // Crear un dispositivo temporal para el preview
      const tempService = new DeviceService();
      tempService.currentDevice = { ...deviceConfig };
      
      return tempService.processMessageWithSignature(sampleMessage);
    } catch (error) {
      console.error('[DeviceService] Error en preview:', error);
      return sampleMessage;
    }
  }

  /**
   * Limpiar datos locales (para testing)
   */
  clearLocalData() {
    try {
      const keys = Object.keys(localStorage).filter(key => key.startsWith(this.storagePrefix));
      keys.forEach(key => localStorage.removeItem(key));
    } catch (error) {
      console.error('[DeviceService] Error limpiando datos:', error);
    }
  }

  /**
   * Verificar si las firmas están habilitadas - MÉTODO REQUERIDO
   */
  isSignatureEnabled() {
    try {
      return this.initialized && 
             this.currentDevice && 
             this.currentDevice.is_signature_enabled === true && 
             this.currentDevice.nickname && 
             this.currentDevice.nickname.trim().length > 0;
    } catch (error) {
      console.error('[DeviceService] ❌ Error verificando estado de firma:', error);
      return false;
    }
  }

  /**
   * Obtener estadísticas de uso
   */
  getUsageStats() {
    try {
      const logsKey = `${this.storagePrefix}message_logs`;
      const logs = JSON.parse(localStorage.getItem(logsKey) || '[]');
      
      const stats = {
        totalMessages: logs.length,
        messagesWithSignature: logs.filter(log => log.metadata?.signature_applied).length,
        lastMessage: logs.length > 0 ? logs[logs.length - 1].sent_at : null,
        nickname: this.currentDevice?.nickname || null,
        signatureEnabled: this.isSignatureEnabled()
      };
      
      return stats;
    } catch (error) {
      console.error('[DeviceService] Error obteniendo estadísticas:', error);
      return null;
    }
  }
}

// Crear instancia singleton y hacer disponible globalmente
const deviceService = new DeviceService();

// Hacer disponible globalmente
window.DeviceService = DeviceService;
window.deviceService = deviceService; 