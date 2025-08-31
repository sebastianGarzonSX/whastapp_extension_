/**
 * Team Service - Gestión de equipos y multicuentas
 * Maneja los dispositivos del equipo y la sincronización entre ellos
 */

class TeamService {
  constructor() {
    this.supabase = null;
    this.currentUser = null;
    this.userDevices = [];
    this.currentDevice = null;
    this.deviceId = null;
    this.teamMembers = new Map(); // Map de dispositivos por nickname
  }

  /**
   * Inicializar servicio de equipo
   */
  async init(supabaseClient, user, deviceService) {
    try {
      this.supabase = supabaseClient;
      this.currentUser = user;
      this.deviceService = deviceService;
      this.deviceId = deviceService?.getDeviceId();
      
      if (user) {
        await this.loadTeamDevices();
        await this.syncCurrentDevice();
      }
      
      return true;
    } catch (error) {
      console.error('[TeamService] ❌ Error en inicialización:', error);
      return false;
    }
  }

  /**
   * Cargar todos los dispositivos del equipo
   */
  async loadTeamDevices() {
    try {
      
      const { data, error } = await this.supabase
        .from('user_devices')
        .select('*')
        .eq('user_id', this.currentUser.id)
        .eq('revoked', false)
        .order('last_seen', { ascending: false });

      if (error) {
        console.error('[TeamService] Error en consulta de dispositivos:', error);
        throw error;
      }

      this.userDevices = data || [];
      this.updateTeamMembersMap();

      // Mostrar información de depuración sobre los dispositivos cargados
      try {
        console.info('[TeamService] Dispositivos cargados', {
          total: this.userDevices.length,
          devices: this.userDevices.map(d => ({
            id: (d.device_id || '').substring(0, 12) + '...',
            nickname: d.nickname,
            platform: d.platform,
            lastSeen: d.last_seen,
            isOnline: this.isDeviceOnline(d)
          }))
        });
      } catch (_) {
        /* noop */
      }
      return this.userDevices;
    } catch (error) {
      console.error('[TeamService] Error cargando dispositivos del equipo:', error);
      return [];
    }
  }

  /**
   * Actualizar mapa de miembros del equipo
   */
  updateTeamMembersMap() {
    this.teamMembers.clear();
    
    this.userDevices.forEach(device => {
      if (device.nickname) {
        this.teamMembers.set(device.nickname, device);
      }
    });
  }

  /**
   * Sincronizar dispositivo actual
   */
  async syncCurrentDevice() {
    try {
      if (!this.deviceId) {
        return null;
      }

      // Buscar dispositivo actual en la lista
      this.currentDevice = this.userDevices.find(d => d.device_id === this.deviceId);
      
      if (!this.currentDevice) {
        // Registrar dispositivo si no existe
        this.currentDevice = await this.deviceService.registerCurrentDevice();
        await this.loadTeamDevices(); // Recargar lista
      }

      return this.currentDevice;
    } catch (error) {
      console.error('[TeamService] Error sincronizando dispositivo:', error);
      return null;
    }
  }

  /**
   * Configurar dispositivo actual
   */
  async configureCurrentDevice(config) {
    try {
      if (!this.deviceId) {
        throw new Error('No hay device ID disponible');
      }

      // Mostrar información de depuración sobre la configuración entrante
      try {
        console.info('[TeamService] Configurando dispositivo', {
          deviceId: (this.deviceId || '').substring(0, 12) + '...',
          nickname: config.nickname,
          currentNickname: this.currentDevice?.nickname
        });
      } catch (_) {
        /* noop */
      }

      // Validar que el nickname no esté en uso
      if (config.nickname && this.isNicknameInUse(config.nickname, this.deviceId)) {
        throw new Error('Este nickname ya está en uso por otro dispositivo del equipo');
      }

      const updatedDevice = await this.deviceService.updateDeviceConfig(config);
      
      // Actualizar dispositivo actual
      this.currentDevice = updatedDevice;

      // Recargar lista de dispositivos
      await this.loadTeamDevices();

      // Mostrar información de depuración sobre la configuración aplicada
      try {
        console.info('[TeamService] Configuración aplicada', {
          nickname: config.nickname,
          deviceId: (this.deviceId || '').substring(0, 12) + '...'
        });
      } catch (_) {
        /* noop */
      }

      return updatedDevice;
    } catch (error) {
      console.error('[TeamService] Error configurando dispositivo:', error);
      throw error;
    }
  }

  /**
   * Verificar si un nickname está en uso
   */
  isNicknameInUse(nickname, excludeDeviceId = null) {
    return this.userDevices.some(device => 
      device.nickname === nickname && 
      device.device_id !== excludeDeviceId
    );
  }

  /**
   * Obtener dispositivos con nickname configurado
   */
  getActiveTeamMembers() {
    return this.userDevices.filter(device => 
      device.nickname && device.nickname.trim() !== ''
    );
  }

  /**
   * Obtener dispositivos sin configurar
   */
  getUnconfiguredDevices() {
    return this.userDevices.filter(device => 
      !device.nickname || device.nickname.trim() === ''
    );
  }

  /**
   * Revocar acceso a un dispositivo
   */
  async revokeDevice(deviceId) {
    try {
      if (deviceId === this.deviceId) {
        throw new Error('No puedes revocar el dispositivo actual');
      }

      await this.deviceService.revokeDevice(deviceId);
      await this.loadTeamDevices();
      
      return true;
    } catch (error) {
      console.error('[TeamService] Error revocando dispositivo:', error);
      throw error;
    }
  }

  /**
   * Obtener estadísticas del equipo
   */
  getTeamStats() {
    const now = new Date();
    const onlineThreshold = 5 * 60 * 1000; // 5 minutos

    const stats = {
      total: this.userDevices.length,
      configured: this.getActiveTeamMembers().length,
      unconfigured: this.getUnconfiguredDevices().length,
      online: this.userDevices.filter(d => {
        const lastSeen = new Date(d.last_seen);
        return (now - lastSeen) < onlineThreshold;
      }).length,
      platforms: {}
    };

    // Contar plataformas
    this.userDevices.forEach(device => {
      const platform = device.platform || 'unknown';
      stats.platforms[platform] = (stats.platforms[platform] || 0) + 1;
    });

    return stats;
  }

  /**
   * Generar reporte de actividad del equipo
   */
  async getActivityReport(days = 7) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await this.supabase
        .from('messages_log')
        .select('device_id, agent_nickname, sent_at')
        .eq('user_id', this.currentUser.id)
        .gte('sent_at', startDate.toISOString())
        .order('sent_at', { ascending: false });

      if (error) throw error;

      // Agrupar por dispositivo/agente
      const activityByAgent = {};
      
      data.forEach(log => {
        const agent = log.agent_nickname || log.device_id;
        if (!activityByAgent[agent]) {
          activityByAgent[agent] = {
            nickname: log.agent_nickname,
            deviceId: log.device_id,
            messageCount: 0,
            lastActivity: null
          };
        }
        
        activityByAgent[agent].messageCount++;
        if (!activityByAgent[agent].lastActivity || 
            new Date(log.sent_at) > new Date(activityByAgent[agent].lastActivity)) {
          activityByAgent[agent].lastActivity = log.sent_at;
        }
      });

      return {
        period: `${days} días`,
        totalMessages: data.length,
        agents: Object.values(activityByAgent)
      };
    } catch (error) {
      console.error('[TeamService] Error generando reporte:', error);
      return {
        period: `${days} días`,
        totalMessages: 0,
        agents: []
      };
    }
  }

  /**
   * Obtener información del dispositivo actual
   */
  getCurrentDeviceInfo() {
    if (!this.currentDevice) {
      return {
        configured: false,
        nickname: null,
        description: null,
        needsSetup: true
      };
    }

    return {
      configured: !!this.currentDevice.nickname,
      nickname: this.currentDevice.nickname,
      description: this.currentDevice.description,
      needsSetup: !this.currentDevice.nickname,
      signatureEnabled: this.currentDevice.is_signature_enabled,
      lastSeen: this.currentDevice.last_seen,
      platform: this.currentDevice.platform
    };
  }

  /**
   * Obtener sugerencias de nickname basadas en el dispositivo
   */
  getNicknameSuggestions() {
    const platform = this.currentDevice?.platform || 'unknown';
    const userEmail = this.currentUser?.email || '';
    const userName = this.currentUser?.user_metadata?.name || '';
    
    const suggestions = [];
    
    // Basado en el nombre del usuario
    if (userName) {
      const firstName = userName.split(' ')[0];
      suggestions.push(firstName);
      suggestions.push(`${firstName}_${platform}`);
    }
    
    // Basado en el email
    if (userEmail) {
      const emailName = userEmail.split('@')[0];
      suggestions.push(emailName);
    }
    
    // Sugerencias por plataforma
    const platformSuggestions = {
      'Windows': ['PC_Principal', 'Escritorio', 'Admin'],
      'macOS': ['Mac_Principal', 'MacBook', 'Admin_Mac'],
      'Linux': ['Linux_Dev', 'Terminal', 'Dev'],
      'Android': ['Móvil', 'Android', 'Celular'],
      'iOS': ['iPhone', 'iOS', 'Móvil_iOS'],
      'Chrome': ['Navegador', 'Chrome', 'Web']
    };
    
    const platformSpecific = platformSuggestions[platform] || ['Agente', 'Soporte', 'Usuario'];
    suggestions.push(...platformSpecific);
    
    // Filtrar duplicados y los que ya están en uso
    const unique = [...new Set(suggestions)];
    return unique.filter(suggestion => !this.isNicknameInUse(suggestion));
  }

  /**
   * Validar configuración de dispositivo
   */
  validateDeviceConfig(config) {
    const errors = [];

    // Validar nickname
    if (!config.nickname || config.nickname.trim().length < 2) {
      errors.push('El nickname debe tener al menos 2 caracteres');
    }

    if (config.nickname && config.nickname.length > 50) {
      errors.push('El nickname no puede exceder 50 caracteres');
    }

    if (config.nickname && !/^[a-zA-Z0-9_\-\s]+$/.test(config.nickname)) {
      errors.push('El nickname solo puede contener letras, números, guiones y espacios');
    }

    if (config.nickname && this.isNicknameInUse(config.nickname, this.deviceId)) {
      errors.push('Este nickname ya está en uso por otro dispositivo');
    }

    // Validar descripción
    if (config.description && config.description.length > 100) {
      errors.push('La descripción no puede exceder 100 caracteres');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Obtener color distintivo para un dispositivo
   */
  getDeviceColor(deviceId) {
    const colors = [
      '#3B82F6', '#10B981', '#F59E0B', '#EF4444',
      '#8B5CF6', '#06B6D4', '#84CC16', '#F97316'
    ];
    
    // Generar hash simple del device ID
    let hash = 0;
    for (let i = 0; i < deviceId.length; i++) {
      hash = deviceId.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    return colors[Math.abs(hash) % colors.length];
  }

  /**
   * Obtener icono para plataforma
   */
  getPlatformIcon(platform) {
    const icons = {
      'Windows': '🖥️',
      'macOS': '💻',
      'Linux': '🐧',
      'Android': '📱',
      'iOS': '📱',
      'Chrome': '🌐',
      'unknown': '❓'
    };
    
    return icons[platform] || icons.unknown;
  }

  /**
   * Formatear tiempo de última actividad
   */
  formatLastSeen(lastSeen) {
    if (!lastSeen) return 'Nunca';
    
    const now = new Date();
    const seen = new Date(lastSeen);
    const diff = now - seen;
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (minutes < 1) return 'Ahora';
    if (minutes < 60) return `Hace ${minutes} min`;
    if (hours < 24) return `Hace ${hours} h`;
    if (days < 7) return `Hace ${days} días`;
    
    return seen.toLocaleDateString();
  }

  /**
   * Verificar si el dispositivo está online
   */
  isDeviceOnline(device) {
    if (!device.last_seen) {
      return false;
    }
    
    const now = new Date();
    const lastSeen = new Date(device.last_seen);
    const threshold = 5 * 60 * 1000; // 5 minutos
    const timeDiff = now - lastSeen;
    
    const isOnline = timeDiff < threshold;

    // Mostrar información de depuración sobre el estado del dispositivo
    try {
      console.info('[TeamService] Estado del dispositivo', {
        id: (device.device_id || '').substring(0, 12) + '...',
        nickname: device.nickname,
        lastSeen: device.last_seen,
        timeDiffMinutes: Math.round(timeDiff / (1000 * 60)),
        isOnline
      });
    } catch (_) {
      /* noop */
    }
    return isOnline;
  }
}

// Exportar instancia singleton
const teamService = new TeamService();

// También hacer disponible globalmente para compatibilidad
if (typeof window !== 'undefined') {
  window.TeamService = TeamService;
  window.teamService = teamService;
}

// Para módulos ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TeamService, teamService };
}
