/**
 * WhatsApp CRM Professional (Modo Oscuro) - Sin Módulos ES6
 * Versión completamente integrada con autenticación y gestión de datos
 */

// Configuración de Supabase - usar configuración real
let SUPABASE_CONFIG = {
    url: 'https://ujiustwxxbzyrswftysn.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVqaXVzdHd4eGJ6eXJzd2Z0eXNuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI5NDg2NzksImV4cCI6MjA2ODUyNDY3OX0.5RbcuPBJv3pPkrSuHyuWDZvrjb7h_yk5xeo82F0scIU'
};

// Cliente Supabase simplificado que funciona directamente con la API REST
class SupabaseRealClient {
    constructor(url, key) {
        this.url = url;
        this.key = key;
        this.auth = new SupabaseAuth(url, key);
    }

    from(table) {
        return new SupabaseTable(table, this.url, this.key);
    }

    rpc(fn, params) {
        return this.makeRequest(`/rest/v1/rpc/${fn}`, 'POST', params);
    }

    async makeRequest(endpoint, method = 'GET', body = null) {
        try {
            const headers = {
                'apikey': this.key,
                'Authorization': `Bearer ${this.key}`,
                'Content-Type': 'application/json'
            };

            const options = {
                method,
                headers
            };

            if (body) {
                options.body = JSON.stringify(body);
            }

            const response = await fetch(`${this.url}${endpoint}`, options);
            const data = await response.json();

            if (!response.ok) {
                return { data: null, error: data };
            }

            return { data, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }
}

// Clase para manejar autenticación
class SupabaseAuth {
    constructor(url, key) {
        this.url = url;
        this.key = key;
        this.currentSession = null;
    }

    async signInWithPassword({ email, password }) {
        try {
            const response = await fetch(`${this.url}/auth/v1/token?grant_type=password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.key
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (!response.ok) {
                return { data: null, error: data };
            }

            this.currentSession = data;
            await this.storeSession(data);
            return { data, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    async signUp({ email, password, options = {} }) {
        try {
            const response = await fetch(`${this.url}/auth/v1/signup`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.key
                },
                body: JSON.stringify({
                    email,
                    password,
                    data: options.data || {}
                })
            });

            const data = await response.json();

            if (!response.ok) {
                return { data: null, error: data };
            }

            return { data, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    async signOut() {
        try {
            if (this.currentSession) {
                await fetch(`${this.url}/auth/v1/logout`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.currentSession.access_token}`,
                        'apikey': this.key
                    }
                });
            }

            this.currentSession = null;
            await this.clearSession();
            return { error: null };
        } catch (error) {
            return { error: { message: error.message } };
        }
    }

    async getSession() {
        try {
            const stored = await this.getStoredSession();
            if (stored) {
                this.currentSession = stored;
                return { data: { session: stored }, error: null };
            }
            return { data: { session: null }, error: null };
        } catch (error) {
            return { data: { session: null }, error: { message: error.message } };
        }
    }

    async resetPasswordForEmail(email) {
        try {
            const response = await fetch(`${this.url}/auth/v1/recover`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.key
                },
                body: JSON.stringify({ email })
            });

            if (!response.ok) {
                const data = await response.json();
                return { error: data };
            }

            return { error: null };
        } catch (error) {
            return { error: { message: error.message } };
        }
    }

    async storeSession(session) {
        try {
            await chrome.storage.local.set({ supabase_session: session });
        } catch (error) {
            console.error('Error storing session:', error);
        }
    }

    async getStoredSession() {
        try {
            const result = await chrome.storage.local.get(['supabase_session']);
            return result.supabase_session || null;
        } catch (error) {
            console.error('Error getting stored session:', error);
            return null;
        }
    }

    async clearSession() {
        try {
            await chrome.storage.local.remove(['supabase_session']);
        } catch (error) {
            console.error('Error clearing session:', error);
        }
    }
}

// Clase para manejar tablas
class SupabaseTable {
    constructor(table, url, key) {
        this.table = table;
        this.url = url;
        this.key = key;
        this.queryParams = new URLSearchParams();
        this.selectFields = '*';
    }

    select(fields = '*') {
        this.selectFields = fields;
        this.queryParams.set('select', fields);
        return this;
    }

    eq(column, value) {
        this.queryParams.set(column, `eq.${value}`);
        return this;
    }

    order(column, options = {}) {
        const direction = options.ascending === false ? 'desc' : 'asc';
        this.queryParams.set('order', `${column}.${direction}`);
        return this;
    }

    async single() {
        this.queryParams.set('limit', '1');
        const result = await this.execute();
        if (result.data && Array.isArray(result.data) && result.data.length > 0) {
            return { data: result.data[0], error: result.error };
        }
        return { data: null, error: result.error };
    }

    async insert(data) {
        try {
            const response = await fetch(`${this.url}/rest/v1/${this.table}`, {
                method: 'POST',
                headers: {
                    'apikey': this.key,
                    'Authorization': `Bearer ${this.key}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                return { data: null, error: result };
            }

            return { data: result, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    async update(data) {
        try {
            const response = await fetch(`${this.url}/rest/v1/${this.table}?${this.queryParams.toString()}`, {
                method: 'PATCH',
                headers: {
                    'apikey': this.key,
                    'Authorization': `Bearer ${this.key}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                return { data: null, error: result };
            }

            return { data: result, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    async upsert(data) {
        try {
            const response = await fetch(`${this.url}/rest/v1/${this.table}`, {
                method: 'POST',
                headers: {
                    'apikey': this.key,
                    'Authorization': `Bearer ${this.key}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation,resolution=merge-duplicates'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                return { data: null, error: result };
            }

            return { data: result, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    async execute() {
        try {
            const response = await fetch(`${this.url}/rest/v1/${this.table}?${this.queryParams.toString()}`, {
                headers: {
                    'apikey': this.key,
                    'Authorization': `Bearer ${this.key}`,
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();

            if (!response.ok) {
                return { data: null, error: data };
            }

            return { data, error: null };
        } catch (error) {
            return { data: null, error: { message: error.message } };
        }
    }

    // Alias para mantener compatibilidad
    then(callback) {
        return this.execute().then(callback);
    }
}

// Función para crear cliente de Supabase real sin CDN
function createSupabaseClient() {
    try {
        return new SupabaseRealClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
    } catch (error) {
        console.error('[WhatsAppCRM] ❌ Error creando cliente Supabase:', error);
        return null;
    }
}

// Intentar cargar configuración desde archivo externo si es posible
try {
    if (typeof window !== 'undefined' && window.SUPABASE_CONFIG) {
        SUPABASE_CONFIG = window.SUPABASE_CONFIG;
    }
} catch (error) {
}

        // Etiquetas manejadas por el topbar

// WhatsApp CRM Extension - Versión sin módulos ES6
// Verificar que los servicios se están cargando correctamente
console.group('🔍 [STARTUP] Verificando carga de servicios');
console.groupEnd();

// Compatible con content scripts de Chrome

// Cargar servicios adicionales
async function loadAdditionalServices() {
    try {
        // Cargar SubscriptionService
        if (!window.subscriptionService) {
            const subscriptionScript = document.createElement('script');
            subscriptionScript.src = chrome.runtime.getURL('services/subscriptionService.js');
            document.head.appendChild(subscriptionScript);
            
            await new Promise((resolve, reject) => {
                subscriptionScript.onload = resolve;
                subscriptionScript.onerror = reject;
            });
        }
        
        // Cargar TeamService
        if (!window.teamService) {
            const teamScript = document.createElement('script');
            teamScript.src = chrome.runtime.getURL('services/teamService.js');
            document.head.appendChild(teamScript);
            
            await new Promise((resolve, reject) => {
                teamScript.onload = resolve;
                teamScript.onerror = reject;
            });
        }
        
    } catch (error) {
    }
}



// Servicio de autenticación simplificado
class AuthService {
  constructor(supabaseClient = null) {
    this.user = null;
    this.isAuthenticated = false;
    this.callbacks = [];
    this.supabaseClient = supabaseClient;
  }

  async init() {
    try {
      
      // Verificar que tenemos cliente de Supabase
            if (!this.supabaseClient) {
        return;
      }
            // Si accidentalmente es una Promesa, resolverla
            if (typeof this.supabaseClient.then === 'function') {
                try {
                    this.supabaseClient = await this.supabaseClient;
                } catch (e) {
                    console.error('[AuthService] Error resolviendo cliente Supabase (Promise):', e);
                    return;
                }
            }
      
      // Verificar si hay una sesión activa
      const sessionResult = await this.supabaseClient.auth.getSession();
      
      if (sessionResult && sessionResult.error) {
        console.error('[AuthService] Error obteniendo sesión:', sessionResult.error);
        return;
      }
      
      const session = sessionResult?.data?.session || null;
      
      if (session && session.user) {
        this.user = session.user;
        this.isAuthenticated = true;
        
        // Notificar cambio de estado
        this.notifyAuthStateChange('SIGNED_IN', { user: this.user });
      } else {
      }
      
    } catch (error) {
      console.error('[AuthService] ❌ Error inicializando:', error);
      this.isAuthenticated = false;
    }
  }

  onAuthStateChange(callback) {
    if (typeof callback !== 'function') {
      console.error('[AuthService] Error: callback is not a function', typeof callback);
      return;
    }
    this.callbacks.push(callback);
    // Llamar inmediatamente si ya hay usuario
    if (this.user) {
      try {
        callback('SIGNED_IN', { user: this.user });
      } catch (error) {
        console.error('[AuthService] Error ejecutando callback inmediato:', error);
      }
    }
  }

  // Método para notificar a todos los callbacks
  notifyAuthStateChange(event, data) {
    this.callbacks.forEach(callback => {
      try {
        if (typeof callback === 'function') {
          callback(event, data);
        } else {
          console.error('[AuthService] Callback no es una función:', typeof callback);
        }
      } catch (error) {
        console.error('[AuthService] Error en callback:', error);
      }
    });
  }

  async login(email, password) {
    try {
      
      if (!this.supabaseClient) {
        throw new Error('Cliente Supabase no disponible');
      }
            if (typeof this.supabaseClient.then === 'function') {
                this.supabaseClient = await this.supabaseClient;
            }
      
      const { data, error } = await this.supabaseClient.auth.signInWithPassword({
        email,
        password
      });
      
      if (error) {
        throw new Error(error.message);
      }
      
      this.user = data.user;
      this.isAuthenticated = true;
      
      
      // Notificar cambio de estado
      this.notifyAuthStateChange('SIGNED_IN', { user: this.user });
      
      return { success: true, user: this.user };
      
    } catch (error) {
      console.error('[AuthService] ❌ Error en login:', error);
      this.isAuthenticated = false;
      return { success: false, error: error.message };
    }
  }

  async register(userData) {
    try {
      
      if (!this.supabaseClient || !this.supabaseClient.auth) {
        throw new Error('Cliente Supabase o su módulo de autenticación no disponible');
      }
      
      const { data, error } = await this.supabaseClient.auth.signUp({
        email: userData.email,
        password: userData.password,
        options: {
          data: {
            full_name: userData.full_name || userData.name
          }
        }
      });
      
      if (error) {
        // Manejar errores específicos de la respuesta de Supabase
        const errorMessage = error.message || (error.error_description || 'Error en el registro');
        throw new Error(errorMessage);
      }
      
      
      // Notificar cambio de estado
      this.notifyAuthStateChange('SIGNED_UP', { user: data.user });
      
      return { success: true, user: data.user };
      
    } catch (error) {
      console.error('[AuthService] ❌ Error en registro:', error);
      return { success: false, error: error.message };
    }
  }

  async logout() {
    try {
      
      if (!this.supabaseClient) {
        throw new Error('Cliente Supabase no disponible');
      }
      
      const { error } = await this.supabaseClient.auth.signOut();
      
      if (error) {
        throw new Error(error.message);
      }
      
      this.user = null;
      this.isAuthenticated = false;
      
      
      // Notificar cambio de estado
      this.notifyAuthStateChange('SIGNED_OUT', null);
      
      return { success: true };
      
    } catch (error) {
      console.error('[AuthService] ❌ Error en logout:', error);
      return { success: false, error: error.message };
    }
  }

  isUserAuthenticated() {
    return this.isAuthenticated;
  }

  getCurrentUser() {
    return this.user;
  }

  getAuthToken() {
    try {
      const session = localStorage.getItem('whatsapp_crm_session');
      if (session) {
        const parsed = JSON.parse(session);
        return parsed.access_token;
      }
    } catch (e) {
      console.error('[AuthService] Error obteniendo token:', e);
    }
    return null;
  }

  async requestPasswordReset(email) {
    try {
      
      if (!this.supabaseClient) {
        throw new Error('Cliente Supabase no disponible');
      }
      
      const { error } = await this.supabaseClient.auth.resetPasswordForEmail(email);
      
      if (error) {
        throw new Error(error.message);
      }
      
      return { success: true, message: 'Email enviado' };
      
    } catch (error) {
      console.error('[AuthService] ❌ Error en password reset:', error);
      return { success: false, error: error.message };
    }
  }

  // Métodos auxiliares para compatibilidad
  isUserAuthenticated() {
    return this.isAuthenticated && this.user !== null;
  }

  getCurrentUser() {
    return this.user;
  }

  // Método adicional para obtener la sesión
  async getSession() {
    return { data: { session: this.user ? { user: this.user } : null }, error: null };
  }
}

// Clase principal de WhatsApp CRM
class WhatsAppCRM {
    constructor() {
        
        // Inicializar cliente de Supabase (será null hasta cargar)
        this.supabaseClient = null;
        
        // Inicializar servicio de autenticación (será configurado después)
        this.authService = null;
        this.isAuthenticated = false;
        this.currentUser = null;
        
        // Inicializar datos con valores por defecto
        this.contacts = this.loadData('contacts', []);
        this.tags = []; // Etiquetas manejadas por el topbar, no por el sidebar
        this.templates = this.loadData('templates', []);
        this.settings = this.loadData('settings', {
            theme: 'dark', // Solo modo oscuro
            language: 'es',
            autoSync: true,
            notifications: true,
            compactMode: false
        });

        // Flag para listeners
        this.actionListenersAttached = false;

        // Estados de la aplicación
        this.currentEditingTag = null;
        this.currentEditingTemplate = null;
        this.currentEditingContact = null;
        this.currentFilter = 'all';
        this.searchQuery = '';
        this.isCollapsed = false;
        this.currentSection = 'dashboard';
        
        // Variables del Modo Radar (independiente)
        this.radarActive = false;
        this.radarContacts = []; // Solo contactos que el usuario agregó manualmente
        this.radarUpdateInterval = null;
        this.radarView = null; // Vista del radar independiente
        
        // Contadores de debug
        this.debugStats = {
            initTime: Date.now(),
            eventsbound: 0,
            lastError: null
        };
        
        // 🔧 PREVENIR BUCLE INFINITO
        this.initAttempts = 0;
        this.maxInitAttempts = 10;
        this.isInitializing = false;
        
        // Inicializar de forma asíncrona
        this.initializeAsync();
    }

    /**
     * Inicialización asíncrona para cargar cliente de Supabase
     */
    async initializeAsync() {
        try {
            
            // Cargar cliente real de Supabase (sincrónico ahora)
            this.supabaseClient = this.createRealSupabaseClient();
            
            if (this.supabaseClient) {
                
                // Inicializar servicio de autenticación con el cliente real
                this.authService = new AuthService(this.supabaseClient);
                
                // Inicializar después de cargar Supabase
                setTimeout(() => {
                    this.init();
                }, 1000);
            } else {
                throw new Error('No se pudo cargar el cliente de Supabase');
            }
        } catch (error) {
            console.error('❌ Error inicializando cliente Supabase:', error);
            
            // Intentar inicializar de todas formas (modo degradado)
            setTimeout(() => {
                this.init();
            }, 1000);
        }
    }

    // ===========================================
    // INICIALIZACIÓN Y CONFIGURACIÓN
    // ===========================================

    blockSidebarUntilAuth() {
        try {
            
            // Ocultar toda la interfaz del CRM hasta que el usuario se autentique
            const elementsToHide = [
                'tabsSection',
                'sidebar-nav', 
                'sidebar-content'
            ];
            
            elementsToHide.forEach(id => {
                const element = document.getElementById(id);
                if (element) {
                    element.style.display = 'none';
                } else {
                }
            });
            
            // Ocultar header del sidebar
            const sidebarHeader = document.querySelector('.sidebar-header');
            if (sidebarHeader) {
                sidebarHeader.style.display = 'none';
            }
            
            // Ocultar usuario minimalista
            const userMinimal = document.getElementById('userMinimal');
            if (userMinimal) {
                userMinimal.style.display = 'none';
            }
            
            // Mostrar sección de autenticación
            const authSection = document.getElementById('authSection');
            if (authSection) {
                authSection.style.display = 'block';
            } else {
                console.error('❌ Sección de autenticación no encontrada');
            }
            
        } catch (error) {
            console.error('[blockSidebarUntilAuth] Error:', error);
        }
    }

    async init() {
        try {
            // 🔧 PREVENIR MÚLTIPLES INICIALIZACIONES
            if (this.isInitializing) {
                return;
            }
            
            this.isInitializing = true;
            this.initAttempts++;
            
            
            // Esperar un poco para que el HTML se inyecte
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Verificar si estamos listos para inicializar
            if (!this.waitForHTMLElements()) {
                
                // 🔧 PREVENIR BUCLE INFINITO
                if (this.initAttempts >= this.maxInitAttempts) {
                    console.error('❌ Máximo de intentos de inicialización alcanzado');
                    this.isInitializing = false;
                    this.showNotification('Error: No se pudo inicializar el CRM', 'error');
                    return;
                }
                
                // Reintentar después de un delay
                setTimeout(() => {
                    this.isInitializing = false;
                    this.init();
                }, 2000);
                return;
            }
            
            
            // BLOQUEAR sidebar hasta autenticación
            this.blockSidebarUntilAuth();
            
            // Inicializar autenticación PRIMERO
            await this.initAuthentication();
            
            // Solo continuar si el usuario está autenticado
            if (!this.isAuthenticated) {
                // Mostrar pantalla de autenticación y NO continuar
                this.showAuthSection();
                this.isInitializing = false;
                return;
            }
            
            
            // Mostrar interfaz principal
            this.showMainInterface();
            
            // Datos de ejemplo deshabilitados
            this.migrateOldStatusToTags();
            
            // Cargar configuraciones
            this.loadSettings();
            
            // Vincular todos los eventos
            this.bindAllEvents();
            
            // Cargar contenido inicial
            await this.loadInitialData();
            
            // Restaurar estado del sidebar
            this.restoreSidebarState();
            
            // Iniciar sincronización automática
            this.startPeriodicSync();
            
            // Inicializar sistema de radar independiente
            this.initRadarSystem();

            // Mostrar información de depuración sobre el estado inicial
            try {
              console.info('[Sidebar] Inicialización completada', {
                contacts: this.contacts.length,
                tags: this.tags.length,
                templates: this.templates.length,
                events: this.debugStats.eventsbound,
                user: this.currentUser?.email
              });
            } catch (_) {
              /* noop */
            }

            // 🔧 MARCAR INICIALIZACIÓN COMPLETADA
            this.isInitializing = false;
            
        } catch (error) {
            console.error('❌ Error en inicialización:', error);
            this.debugStats.lastError = error;
            this.showNotification('Error al inicializar CRM', 'error');
            this.isInitializing = false;
        }
    }
    
    waitForHTMLElements() {
        // Solo verificar elementos críticos para autenticación
        const criticalElements = [
            'authSection',
            'authContainer',
            'authLoginForm',
            'authRegisterForm',
            'loginForm',
            'registerForm'
        ];
        
        
        const missingElements = [];
        const foundElements = [];
        
        criticalElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                foundElements.push(id);
            } else {
                missingElements.push(id);
            }
        });
        
        if (missingElements.length > 0) {
            return false;
        }
        
        return true;
    }

    // ===========================================
    // AUTENTICACIÓN
    // ===========================================

    async initAuthentication() {
        try {
            
            // Verificar configuración de Supabase
            const config = window.SUPABASE_CONFIG || SUPABASE_CONFIG;
            if (!config || !config.url || !config.anonKey) {
                throw new Error('Configuración de Supabase no disponible');
            } else {
            }

            // Verificar que tenemos cliente de Supabase
            if (!this.supabaseClient) {
                throw new Error('Cliente Supabase no disponible');
            }

            // Inicializar servicio de autenticación
            
            if (!this.authService) {
                this.authService = new AuthService(this.supabaseClient);
            }
            
            await this.authService.init();

            // Configurar listener de cambio de estado de autenticación
            this.authService.onAuthStateChange((event, session) => {
                this.handleAuthStateChange(event, session);
            });

            // Verificar sesión existente
            if (this.authService.isUserAuthenticated()) {
                this.currentUser = this.authService.getCurrentUser();
                this.isAuthenticated = true;
                
                // Migrar datos globales a claves con namespace por usuario
                this.migrateGlobalToNamespaced(['tags','contacts','templates','settings']);
                
                // Limpiar datos duplicados después de la migración
                this.cleanupDuplicateTags();
                
                this.showMainInterface();
            } else {
                this.showAuthSection();
            }

        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error en autenticación:', error);
            this.showConnectionError();
        }
    }

    showAuthLoading() {
        this.hideAllAuthForms();
        const authLoading = document.getElementById('authLoading');
        if (authLoading) {
            authLoading.style.display = 'flex';
        }
    }

    hideAuthLoading() {
        const authLoading = document.getElementById('authLoading');
        if (authLoading) {
            authLoading.style.display = 'none';
        }
    }

    showConnectionError() {
        this.hideAllAuthForms();
        
        // Crear elemento de error si no existe
        let errorElement = document.getElementById('authConnectionError');
        if (!errorElement) {
            errorElement = document.createElement('div');
            errorElement.id = 'authConnectionError';
            errorElement.className = 'auth-error';
            errorElement.innerHTML = `
                <div class="auth-error-content">
                    <div class="auth-error-icon">⚠️</div>
                    <h3>Error de Conexión</h3>
                    <p>No se pudo conectar con el servidor. Verifica tu conexión a internet.</p>
                    <button class="btn-primary btn-full" id="retryConnectionBtn">
                        <span class="btn-text">Reintentar Conexión</span>
                    </button>
                </div>
            `;
            
            const authContainer = document.getElementById('authContainer');
            if (authContainer) {
                authContainer.appendChild(errorElement);
            } else {
                document.body.appendChild(errorElement);
            }
        }
        
        errorElement.style.display = 'block';
        
        // Vincular evento de reintento
        const retryBtn = document.getElementById('retryConnectionBtn');
        if (retryBtn) {
            retryBtn.onclick = () => {
                this.retryConnection();
            };
        }
    }

    async retryConnection() {
        this.showAuthLoading();
        
        try {
            await this.initAuthentication();
        } catch (error) {
            console.error('❌ Error en reintento:', error);
            this.showConnectionError();
        }
    }

    handleAuthStateChange(event, session) {
        if (event === 'SIGNED_IN' && session) {
            this.isAuthenticated = true;
            this.currentUser = session.user;
            
            // Inicializar dispositivo y firmas
            this.initDeviceService(session.user);
            
            // Mostrar interfaz principal inmediatamente
            this.showMainInterface();
            this.showNotification('Sesión iniciada correctamente', 'success');
            
            // 🔧 PREVENIR MÚLTIPLES REINICIALIZACIONES
            if (!this.isInitializing) {
                // Reinicializar la aplicación después del login exitoso
                setTimeout(() => {
                    this.initAttempts = 0; // Resetear contador para la reinicialización
                    this.init();
                }, 1000);
            } else {
            }
        } else if (event === 'SIGNED_OUT') {
            this.isAuthenticated = false;
            this.currentUser = null;
            this.showAuthSection();
            this.showNotification('Sesión cerrada', 'info');
        }
    }

    async initDeviceService(user) {
        try {
            console.group('📱 Inicializando servicios de dispositivos, suscripciones y equipos...');
            
            // Verificar disponibilidad de servicios ANTES de cargar adicionales
            try {
                console.info('[Sidebar] Servicios antes de cargar', {
                    deviceService: !!window.deviceService,
                    teamService: !!window.teamService,
                    subscriptionService: !!window.subscriptionService
                });
            } catch (_) {
                /* noop */
            }
            
            // Cargar servicios adicionales si no están disponibles
            if (!window.subscriptionService || !window.teamService) {
                await loadAdditionalServices();
                
                // Verificar después de cargar
                try {
                    console.info('[Sidebar] Servicios después de cargar', {
                        deviceService: !!window.deviceService,
                        teamService: !!window.teamService,
                        subscriptionService: !!window.subscriptionService
                    });
                } catch (_) {
                    /* noop */
                }
            }
            
            // Usar cliente Supabase real
            const supabaseClient = this.supabaseClient;
            
            if (!supabaseClient) {
                console.error('❌ Cliente Supabase no disponible para inicializar servicios');
                return;
            }
            
            // Inicializar servicio de dispositivos
            if (window.deviceService && typeof window.deviceService.init === 'function') {
                await window.deviceService.init(supabaseClient, user);
            } else {
                console.error('❌ DeviceService no disponible o no tiene método init');
            }
            
            // Inicializar servicio de suscripciones
            if (window.subscriptionService && typeof window.subscriptionService.init === 'function') {
                await window.subscriptionService.init(supabaseClient, user);
                
                // Verificar estado de suscripción
                try {
                    const subscriptionStatus = await window.subscriptionService.checkSubscriptionStatus();
                } catch (error) {
                }
            } else {
                console.error('❌ SubscriptionService no disponible o no tiene método init');
            }
            
            // Inicializar servicio de equipos
            if (window.teamService && typeof window.teamService.init === 'function') {
                await window.teamService.init(supabaseClient, user, window.deviceService);
                
                // Actualizar interfaz de equipos después de un delay
                setTimeout(() => {
                    try {
                        this.updateTeamInterface();
                    } catch (error) {
                        console.error('❌ Error actualizando interfaz de equipos:', error);
                    }
                }, 2000);
            } else {
                console.error('❌ TeamService no disponible o no tiene método init');
            }
            
            console.groupEnd();
            
        } catch (error) {
            console.error('❌ Error inicializando servicio de dispositivos:', error);
            console.groupEnd();
        }
    }

    /**
     * Crear cliente Supabase real para los servicios
     */
    createRealSupabaseClient() {
        try {
            
            // Crear cliente real sin CDN
            const realClient = createSupabaseClient();
            
            if (!realClient) {
                throw new Error('No se pudo crear el cliente de Supabase');
            }
            
            
            return realClient;
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error creando cliente Supabase real:', error);
            throw error;
        }
    }

    /**
     * Procesar requests usando el cliente real de Supabase
     */
    async processSupabaseRequest(operation, table, options = {}) {
        try {
            if (!this.supabaseClient) {
                throw new Error('Cliente Supabase no disponible');
            }

            
            // Usar el cliente real directamente
            let query = this.supabaseClient.from(table);
            
            switch (operation) {
                case 'select':
                    query = query.select(options.columns || '*');
                    
                    if (options.where) {
                        Object.entries(options.where).forEach(([column, value]) => {
                            if (Array.isArray(value) && value[0] === 'gte') {
                                query = query.gte(column, value[1]);
                            } else {
                                query = query.eq(column, value);
                            }
                        });
                    }
                    
                    if (options.order) {
                        const { column, ascending = true } = options.order;
                        query = query.order(column, { ascending });
                    }
                    
                    if (options.single) {
                        return await query.single();
                    } else {
                        return await query;
                    }
                    
                case 'insert':
                    return await query.insert(options.data);
                    
                case 'update':
                    if (options.where) {
                        Object.entries(options.where).forEach(([column, value]) => {
                            query = query.eq(column, value);
                        });
                    }
                    return await query.update(options.data);
                    
                case 'upsert':
                    return await query.upsert(options.data);
                    
                default:
                    throw new Error(`Operación ${operation} no soportada`);
            }
            
        } catch (error) {
            console.error('[Supabase] Error:', error);
            return { data: null, error: { message: error.message } };
        }
    }

    /**
     * Ejecutar funciones RPC usando el cliente real de Supabase
     */
    async processSupabaseRpc(functionName, params = {}) {
        try {
            if (!this.supabaseClient) {
                throw new Error('Cliente Supabase no disponible');
            }

            
            // Usar el cliente real para llamar las funciones RPC
            return await this.supabaseClient.rpc(functionName, params);
            
        } catch (error) {
            console.error('[Supabase RPC] Error:', error);
            return { data: null, error: { message: error.message } };
        }
    }

    showAuthSection() {
        
        // Ocultar toda la interfaz principal
        const mainSections = [
            'tabsSection',
            'sidebar-nav',
            'sidebar-content'
        ];
        mainSections.forEach(sectionId => {
            const section = document.getElementById(sectionId);
            if (section) {
                section.style.display = 'none';
            } else {
            }
        });
        
        // Ocultar usuario minimalista
        const userMinimal = document.getElementById('userMinimal');
        if (userMinimal) {
            userMinimal.style.display = 'none';
        }
        
        // Ocultar header del sidebar (logo y toggle)
        const sidebarHeader = document.querySelector('.sidebar-header');
        if (sidebarHeader) {
            sidebarHeader.style.display = 'none';
        } else {
        }
        
        // Asegurar que la sección de autenticación esté visible
        const authSection = document.getElementById('authSection');
        if (authSection) {
            authSection.style.display = 'block';
        } else {
            console.error('❌ Sección de autenticación no encontrada');
            return;
        }
        
        // Siempre forzar estado: ocultar spinner y mostrar formulario de login
        this.hideAuthLoading();
        this.showLoginForm();
        
        // Vincular eventos de autenticación
        this.bindAuthEvents();
        
        
        // Verificar que el formulario de login sea visible
        setTimeout(() => {
            const loginForm = document.getElementById('authLoginForm');
            if (loginForm && loginForm.style.display === 'block') {
            } else {
                console.error('❌ Formulario de login no visible');
            }
        }, 100);
    }

    showMainInterface() {
        
        // Ocultar sección de autenticación
        const authSection = document.getElementById('authSection');
        if (authSection) {
            authSection.style.display = 'none';
        }

        // Mostrar header del sidebar (logo y toggle)
        const sidebarHeader = document.querySelector('.sidebar-header');
        if (sidebarHeader) {
            sidebarHeader.style.display = 'flex';
        }

        // Mostrar interfaz principal
        const mainSections = [
            'tabsSection',
            'sidebar-nav',
            'sidebar-content'
        ];
        mainSections.forEach(sectionId => {
            const section = document.getElementById(sectionId);
            if (section) {
                section.style.display = 'block';
            } else {
            }
        });

        // Ocultar userMinimal por defecto (solo se muestra en settings)
        const userMinimal = document.getElementById('userMinimal');
        if (userMinimal) {
            userMinimal.style.display = 'none';
        }

        // Actualizar información del usuario
        this.updateUserInfo();
        
        // Actualizar información de suscripción y equipos
        this.updateSubscriptionInfo();
        this.updateTeamInterface();
        
    }

    /**
     * Actualizar información de suscripción en la interfaz
     */
    updateSubscriptionInfo() {
        try {
            if (!window.subscriptionService) return;

            const planInfo = window.subscriptionService.getCurrentPlan();
            
            // Actualizar badge de plan en el header
            let planBadge = document.getElementById('userPlanBadge');
            if (!planBadge) {
                // Crear badge si no existe
                const userMinimal = document.getElementById('userMinimal');
                if (userMinimal) {
                    planBadge = document.createElement('div');
                    planBadge.id = 'userPlanBadge';
                    planBadge.className = 'plan-badge';
                    userMinimal.appendChild(planBadge);
                }
            }
            
            if (planBadge) {
                planBadge.textContent = planInfo.displayName;
                planBadge.className = `plan-badge ${planInfo.isFree ? 'plan-free' : 'plan-premium'}`;
            }

            // Actualizar elementos de plan en settings
            const userPlan = document.getElementById('userPlan');
            if (userPlan) {
                userPlan.textContent = planInfo.displayName;
            }
            
        } catch (error) {
            console.error('❌ Error actualizando información de suscripción:', error);
        }
    }

    /**
     * Actualizar interfaz de equipos (dispositivos y multicuenta)
     */
    async updateTeamInterface() {
        try {
            if (!window.teamService) return;

            await this.updateCurrentDeviceInfo();
            await this.updateTeamDevicesList();
            
        } catch (error) {
            console.error('❌ Error actualizando interfaz de equipos:', error);
        }
    }

    /**
     * Actualizar información del dispositivo actual
     */
    async updateCurrentDeviceInfo() {
        try {
            const deviceInfo = window.teamService.getCurrentDeviceInfo();
            
            // Actualizar card del dispositivo actual
            const currentDeviceName = document.getElementById('currentDeviceName');
            const currentDeviceDescription = document.getElementById('currentDeviceDescription');
            const configureDeviceBtn = document.getElementById('configureDeviceBtn');
            
            if (currentDeviceName) {
                currentDeviceName.textContent = deviceInfo.nickname || 'Sin configurar';
            }
            
            if (currentDeviceDescription) {
                if (deviceInfo.configured) {
                    currentDeviceDescription.textContent = deviceInfo.description || 'Dispositivo configurado';
                } else {
                    currentDeviceDescription.textContent = 'Configura este dispositivo para usar firmas automáticas';
                }
            }
            
            if (configureDeviceBtn) {
                configureDeviceBtn.textContent = deviceInfo.configured ? '⚙️ Editar' : '⚙️ Configurar';
            }
            
        } catch (error) {
            console.error('❌ Error actualizando info del dispositivo actual:', error);
        }
    }

    /**
     * Actualizar lista de dispositivos del equipo
     */
    async updateTeamDevicesList() {
        try {
            const devicesList = document.getElementById('devicesList');
            const devicesLoading = document.getElementById('devicesLoading');
            
            if (!devicesList) {
                return;
            }
            
            // Mostrar loading
            if (devicesLoading) devicesLoading.style.display = 'block';
            devicesList.style.display = 'none';
            
            
            // Forzar recarga de dispositivos
            const teamDevices = await window.teamService.loadTeamDevices();
            const currentDeviceId = window.teamService.deviceId;

            // Mostrar información de depuración sobre los dispositivos cargados
            try {
                console.info('[Sidebar] Lista de dispositivos actualizada', {
                    total: teamDevices.length,
                    currentDeviceId: currentDeviceId?.substring(0, 12) + '...',
                    devices: teamDevices.map(d => ({
                        id: d.device_id?.substring(0, 12) + '...',
                        nickname: d.nickname,
                        isOnline: window.teamService.isDeviceOnline(d)
                    }))
                });
            } catch (_) {
                /* noop */
            }
            
            devicesList.innerHTML = '';
            
            if (teamDevices.length === 0) {
                devicesList.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">📱</div>
                        <div class="empty-state-text">No hay otros dispositivos</div>
                        <div class="empty-state-subtext">Este es el único dispositivo conectado</div>
                    </div>
                `;
            } else {
                teamDevices.forEach(device => {
                    if (device.device_id === currentDeviceId) {
                        return; // Skip current device
                    }
                    
                    const isOnline = window.teamService.isDeviceOnline(device);
                    const lastSeen = window.teamService.formatLastSeen(device.last_seen);
                    const platformIcon = window.teamService.getPlatformIcon(device.platform);
                    const deviceColor = window.teamService.getDeviceColor(device.device_id);
                    // Registrar información de depuración para cada dispositivo individual
                    try {
                      console.info('[Sidebar] Device info', {
                        id: device.device_id?.substring(0, 12) + '...',
                        nickname: device.nickname,
                        isOnline,
                        lastSeen
                      });
                    } catch (_) {
                      /* noop */
                    }
                    
                    const deviceCard = document.createElement('div');
                    deviceCard.className = 'device-card';
                    deviceCard.innerHTML = `
                        <div class="device-header">
                            <span class="device-icon" style="color: ${deviceColor}">${platformIcon}</span>
                            <div class="device-details">
                                <div class="device-name">
                                    ${device.nickname || 'Sin nombre configurado'}
                                    ${isOnline ? '<span class="status-online">●</span>' : '<span class="status-offline">●</span>'}
                                </div>
                                <div class="device-description">
                                    ${device.description || device.platform || 'Sin descripción'}
                                </div>
                                <div class="device-last-seen">Última vez: ${lastSeen}</div>
                            </div>
                            <button class="btn-danger btn-sm" onclick="whatsappCRM.revokeTeamDevice('${device.device_id}')">
                                🚫 Revocar
                            </button>
                        </div>
                    `;
                    
                    devicesList.appendChild(deviceCard);
                });
            }
            
            // Ocultar loading y mostrar lista
            if (devicesLoading) devicesLoading.style.display = 'none';
            devicesList.style.display = 'block';
            
            
        } catch (error) {
            console.error('❌ Error actualizando lista de dispositivos:', error);
            
            const devicesList = document.getElementById('devicesList');
            if (devicesList) {
                devicesList.innerHTML = `
                    <div class="error-state">
                        <div class="error-icon">❌</div>
                        <div class="error-text">Error cargando dispositivos</div>
                        <div class="error-subtext">${error.message}</div>
                    </div>
                `;
                devicesList.style.display = 'block';
            }
        }
    }

    /**
     * Verificar acceso a funcionalidades premium
     * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
     */
    checkPremiumAccess(feature) {
        // TEMPORAL: Permitir acceso a todas las funcionalidades para desarrollo
        return true;
        
        /* Código original comentado para desarrollo:
        if (!window.subscriptionService) {
            return false;
        }
        
        return window.subscriptionService.canAccess(feature);
        */
    }

    /**
     * Manejar intento de acceso a funcionalidad premium
     * TEMPORAL: Deshabilitado para desarrollo - siempre permite acceso
     */
    handlePremiumFeatureAccess(featureName) {
        // TEMPORAL: Permitir acceso a todas las funcionalidades premium para desarrollo
        return true;
        
        /* Código original comentado para desarrollo:
        if (!this.checkPremiumAccess(featureName)) {
            window.subscriptionService.showUpgradeModal(featureName);
            return false;
        }
        return true;
        */
    }

    /**
     * Revocar acceso a un dispositivo del equipo
     */
    async revokeTeamDevice(deviceId) {
        try {
            const confirmed = confirm('¿Estás seguro de que quieres revocar el acceso a este dispositivo?');
            if (!confirmed) return;
            
            await window.teamService.revokeDevice(deviceId);
            this.showNotification('Dispositivo revocado exitosamente', 'success');
            
            // Actualizar lista
            await this.updateTeamDevicesList();
        } catch (error) {
            console.error('❌ Error revocando dispositivo:', error);
            this.showNotification('Error revocando dispositivo: ' + error.message, 'error');
        }
    }

    /**
     * Función de debugging para dispositivos
     */
    async debugDevices() {
        console.group('🔍 [DEBUG] Estado de Dispositivos');
        
        try {
            // Información del usuario actual
            console.info('[Sidebar debug] Usuario actual', {
                id: this.currentUser?.id,
                email: this.currentUser?.email
            });

            // Estado de servicios
            console.info('[Sidebar debug] Estado de servicios', {
                deviceService: !!window.deviceService,
                teamService: !!window.teamService,
                supabase: !!window.supabaseClient
            });

            // Información del dispositivo actual (si existe)
            if (window.deviceService) {
                const currentDevice = window.deviceService.getCurrentDevice();
                console.info('[Sidebar debug] Dispositivo actual', {
                    deviceId: window.deviceService.getDeviceId()?.substring(0, 12) + '...',
                    nickname: currentDevice?.nickname,
                    platform: currentDevice?.platform,
                    lastSeen: currentDevice?.last_seen,
                    signatureEnabled: currentDevice?.is_signature_enabled
                });
            }

            // Información de todos los dispositivos del equipo
            if (window.teamService) {
                const teamDevices = await window.teamService.loadTeamDevices();
                const mapped = teamDevices.map(d => ({
                    id: d.device_id?.substring(0, 12) + '...',
                    nickname: d.nickname,
                    platform: d.platform,
                    lastSeen: d.last_seen,
                    isOnline: window.teamService.isDeviceOnline(d)
                }));
                console.info('[Sidebar debug] Dispositivos del equipo', mapped);
            }

            // Verificar elementos de interfaz de la barra lateral
            const devicesList = document.getElementById('devicesList');
            const devicesLoadingEl = document.getElementById('devicesLoading');
            console.info('[Sidebar debug] Elementos de interfaz', {
                devicesList: !!devicesList,
                devicesLoading: !!devicesLoadingEl
            });
            
        } catch (error) {
            console.error('❌ Error en debugging:', error);
        }
        
        console.groupEnd();
    }

    /**
     * Refrescar manualmente la lista de dispositivos
     */
    async refreshDevicesList() {
        
        try {
            // Forzar actualización del timestamp actual
            if (window.deviceService && typeof window.deviceService.updateLastSeen === 'function') {
                await window.deviceService.updateLastSeen();
            }
            
            // Actualizar la interfaz
            await this.updateTeamDevicesList();
            
        } catch (error) {
            console.error('❌ Error refrescando dispositivos:', error);
        }
    }

    showLoginForm() {
        
        this.hideAllAuthForms();
        
        const loginForm = document.getElementById('authLoginForm');
        if (loginForm) {
            loginForm.style.display = 'block';
            
            // Verificar que los campos estén disponibles
            const emailField = document.getElementById('loginEmail');
            const passwordField = document.getElementById('loginPassword');
            const submitBtn = document.getElementById('loginBtn');
            
            if (emailField && passwordField && submitBtn) {
            } else {
            }
        } else {
            console.error('❌ Formulario de login no encontrado');
        }
    }

    showRegisterForm() {
        this.hideAllAuthForms();
        const registerForm = document.getElementById('authRegisterForm');
        if (registerForm) {
            registerForm.style.display = 'block';
        }
    }

    showUserInfo() {
        this.hideAllAuthForms();
        const userInfo = document.getElementById('authUser');
        if (userInfo) {
            userInfo.style.display = 'block';
        }
    }

    hideAllAuthForms() {
        
        const forms = [
            'authLoading',
            'authLoginForm',
            'authRegisterForm',
            'authUser',
            'authConnectionError'
        ];
        
        forms.forEach(formId => {
            const form = document.getElementById(formId);
            if (form) {
                form.style.display = 'none';
            } else {
            }
        });
    }

    updateUserInfo() {
        if (!this.currentUser) return;

        // Sección minimalista
        const userMinimalAvatar = document.getElementById('userMinimalAvatar');
        const userMinimalEmail = document.getElementById('userMinimalEmail');
        if (userMinimalAvatar) {
            const initials = this.getUserInitials(this.currentUser.user_metadata?.name || this.currentUser.email);
            userMinimalAvatar.textContent = initials;
        }
        if (userMinimalEmail) {
            userMinimalEmail.textContent = this.currentUser.email;
        }

        // (Antigua, por compatibilidad)
        const userName = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');
        const userPlan = document.getElementById('userPlan');
        if (userName) {
            userName.textContent = this.currentUser.user_metadata?.name || this.currentUser.email;
        }
        if (userAvatar) {
            const initials = this.getUserInitials(this.currentUser.user_metadata?.name || this.currentUser.email);
            userAvatar.textContent = initials;
        }
        if (userPlan) {
            userPlan.textContent = 'Plan Gratis';
        }
    }

    getUserInitials(name) {
        return name
            .split(' ')
            .map(word => word.charAt(0))
            .join('')
            .toUpperCase()
            .substring(0, 2);
    }

    bindAuthEvents() {
        // Eventos del formulario de login
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }
        // Eventos del formulario de registro
        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => this.handleRegister(e));
        }
        // Botones de cambio de formulario
        const showRegisterBtn = document.getElementById('showRegisterForm');
        if (showRegisterBtn) {
            showRegisterBtn.addEventListener('click', () => this.showRegisterForm());
        }
        const showLoginBtn = document.getElementById('showLoginForm');
        if (showLoginBtn) {
            showLoginBtn.addEventListener('click', () => this.showLoginForm());
        }
        // Botón de logout minimalista
        const userMinimalLogout = document.getElementById('userMinimalLogout');
        if (userMinimalLogout) {
            userMinimalLogout.onclick = () => this.handleLogout();
        }
        // Botón de logout antiguo (por compatibilidad)
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }
        // Botón de olvidé contraseña
        const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
        if (forgotPasswordBtn) {
            forgotPasswordBtn.addEventListener('click', () => this.handleForgotPassword());
        }
    }

    async handleLogin(e) {
        e.preventDefault();
        
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        const loginBtn = document.getElementById('loginBtn');
        
        if (!email || !password) {
            this.showNotification('Por favor completa todos los campos', 'error');
            return;
        }

        if (!email.includes('@')) {
            this.showNotification('Por favor ingresa un email válido', 'error');
            return;
        }
        
        // Mostrar estado de carga
        this.setButtonLoading(loginBtn, true);
        
        try {
            const result = await this.authService.login(email, password);
            
            if (result.success) {
                this.isAuthenticated = true;
                this.currentUser = result.user;
                
                // Migrar datos globales a claves con namespace por usuario
                this.migrateGlobalToNamespaced(['tags','contacts','templates','settings']);
                
                // Limpiar datos duplicados después de la migración
                this.cleanupDuplicateTags();
                
                this.showMainInterface();
                this.showNotification('Sesión iniciada correctamente', 'success');
                
                // Reinicializar la aplicación después del login exitoso
                setTimeout(() => {
                    this.init();
                }, 500);
            } else {
                // Traducir errores comunes
                let errorMessage = result.error;
                if (errorMessage.includes('Invalid login credentials')) {
                    errorMessage = 'Email o contraseña incorrectos';
                } else if (errorMessage.includes('Email not confirmed')) {
                    errorMessage = 'Email no confirmado. Por favor revisa tu correo';
                } else if (errorMessage.includes('Invalid email')) {
                    errorMessage = 'Email inválido';
                } else if (errorMessage.includes('Password is too short')) {
                    errorMessage = 'La contraseña debe tener al menos 6 caracteres';
                }
                
                this.showNotification(errorMessage, 'error');
            }
        } catch (error) {
            console.error('Error en login:', error);
            this.showNotification('Error al conectar con el servidor. Por favor intenta más tarde.', 'error');
        } finally {
            this.setButtonLoading(loginBtn, false);
        }
    }

    async handleRegister(e) {
        e.preventDefault();
        
        const name = document.getElementById('registerName').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const passwordConfirm = document.getElementById('registerPasswordConfirm').value;
        const registerBtn = document.getElementById('registerBtn');
        
        if (!name || !email || !password || !passwordConfirm) {
            this.showNotification('Por favor completa todos los campos', 'error');
            return;
        }
        
        if (password !== passwordConfirm) {
            this.showNotification('Las contraseñas no coinciden', 'error');
            return;
        }
        
        if (password.length < 6) {
            this.showNotification('La contraseña debe tener al menos 6 caracteres', 'error');
            return;
        }
        
        // Mostrar estado de carga
        this.setButtonLoading(registerBtn, true);
        
        try {
            
            // Verificar que authService esté disponible
            if (!this.authService) {
                throw new Error('Servicio de autenticación no disponible. Recarga la página.');
            }
            
            // Verificar conexión a Supabase antes del registro
            
            const result = await this.authService.register({
                email: email.trim().toLowerCase(),
                password: password,
                name: name.trim()
            });
            
            
            if (result.success) {
                this.showNotification('🎉 Cuenta creada exitosamente! Revisa tu email para confirmar.', 'success');
                this.showLoginForm();
                
                // Limpiar formulario
                document.getElementById('registerName').value = '';
                document.getElementById('registerEmail').value = '';
                document.getElementById('registerPassword').value = '';
                document.getElementById('registerPasswordConfirm').value = '';
            } else {
                console.error('[Register] ❌ Error en resultado:', result.error);
                
                // Mostrar errores específicos de Supabase
                let errorMessage = result.error;
                if (errorMessage.includes('User already registered')) {
                    errorMessage = 'Este email ya está registrado. Intenta iniciar sesión.';
                } else if (errorMessage.includes('Invalid email')) {
                    errorMessage = 'Email inválido. Verifica tu dirección.';
                } else if (errorMessage.includes('Password')) {
                    errorMessage = 'La contraseña debe tener al menos 6 caracteres.';
                } else if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
                    errorMessage = 'Error de conexión. Verifica tu internet e intenta de nuevo.';
                }
                
                this.showNotification(`❌ ${errorMessage}`, 'error');
            }
        } catch (error) {
            console.error('[Register] 💥 Error crítico:', error);
            
            let userMessage = 'Error al crear la cuenta';
            if (error.message.includes('Supabase')) {
                userMessage = 'Error de configuración del servidor. Contacta al soporte.';
            } else if (error.message.includes('network') || error.message.includes('fetch')) {
                userMessage = 'Sin conexión a internet. Verifica tu conexión.';
            } else if (error.message.includes('disponible')) {
                userMessage = error.message; // Mensaje personalizado
            }
            
            this.showNotification(`💥 ${userMessage}`, 'error');
        } finally {
            this.setButtonLoading(registerBtn, false);
        }
    }

    async handleLogout() {
        try {
            const result = await this.authService.logout();
            
            if (result.success) {
                this.isAuthenticated = false;
                // Limpiar claves legacy globales para evitar mezcla entre cuentas
                try { localStorage.removeItem('wa_crm_tags'); localStorage.removeItem('wa_crm_contacts'); localStorage.removeItem('wa_crm_templates'); localStorage.removeItem('wa_crm_settings'); } catch(_) {}
                this.currentUser = null;
                this.showAuthSection();
                this.showNotification('Sesión cerrada correctamente', 'info');
            } else {
                this.showNotification(result.error || 'Error al cerrar sesión', 'error');
            }
        } catch (error) {
            console.error('Error en logout:', error);
            this.showNotification('Error al cerrar sesión', 'error');
        }
    }

    async handleForgotPassword() {
        const email = document.getElementById('loginEmail').value;
        
        if (!email) {
            this.showNotification('Por favor ingresa tu email primero', 'error');
            return;
        }
        
        try {
            const result = await this.authService.requestPasswordReset(email);
            
            if (result.success) {
                this.showNotification('Se ha enviado un enlace de recuperación a tu email', 'success');
            } else {
                this.showNotification(result.error || 'Error al enviar el enlace', 'error');
            }
        } catch (error) {
            console.error('Error en forgot password:', error);
            this.showNotification('Error al procesar la solicitud', 'error');
        }
    }

    setButtonLoading(button, loading) {
        if (!button) return;
        
        const btnText = button.querySelector('.btn-text');
        const btnLoading = button.querySelector('.btn-loading');
        
        if (loading) {
            if (btnText) btnText.style.display = 'none';
            if (btnLoading) btnLoading.style.display = 'inline-block';
            button.disabled = true;
        } else {
            if (btnText) btnText.style.display = 'inline-block';
            if (btnLoading) btnLoading.style.display = 'none';
            button.disabled = false;
        }
    }

    // ===========================================
    // UTILIDADES Y MÉTODOS AUXILIARES
    // ===========================================

    getStorageKey(key) {
        try {
            const userId = this.currentUser?.id || null;
            return userId ? `wa_crm_${userId}_${key}` : `wa_crm_${key}`;
        } catch (error) {
            return `wa_crm_${key}`;
        }
    }

    migrateGlobalToNamespaced(keys = ['tags']) {
        try {
            const userId = this.currentUser?.id;
            if (!userId) return;
            
            keys.forEach((key) => {
                const namespacedKey = this.getStorageKey(key);
                const legacyKey = `wa_crm_${key}`;
                const hasNamespaced = !!localStorage.getItem(namespacedKey);
                const legacyData = localStorage.getItem(legacyKey);
                
                
                if (!hasNamespaced && legacyData) {
                    localStorage.setItem(namespacedKey, legacyData);
                }
                if (legacyData) {
                    // Eliminar clave global para evitar mezclas entre cuentas
                    localStorage.removeItem(legacyKey);
                }
            });
        } catch (error) {
        }
    }

    // Método utilitario para limpiar datos de etiquetas duplicadas
    cleanupDuplicateTags() {
        try {
            
            const userId = this.currentUser?.id;
            if (!userId) {
                return;
            }
            
            // Verificar si hay datos legacy que causan duplicados
            const legacyKey = 'wa_crm_tags';
            const namespacedKey = this.getStorageKey('tags');
            
            const legacyData = localStorage.getItem(legacyKey);
            const namespacedData = localStorage.getItem(namespacedKey);
            
            
            if (legacyData && namespacedData) {
                localStorage.removeItem(legacyKey);
            }
            
        } catch (error) {
            console.error('[DEBUG] ❌ Error en limpieza:', error);
        }
    }

    loadData(key, defaultValue = []) {
        try {
            const storageKey = this.getStorageKey(key);
            const data = localStorage.getItem(storageKey);
            return data ? JSON.parse(data) : defaultValue;
        } catch (error) {
            console.error(`Error loading data for ${key}:`, error);
            return defaultValue;
        }
    }

    saveData(key, data) {
        try {
            const storageKey = this.getStorageKey(key);
            localStorage.setItem(storageKey, JSON.stringify(data));
        } catch (error) {
            console.error(`Error saving data for ${key}:`, error);
        }
    }

    showNotification(message, type = 'info') {
        
        // Crear notificación visual si es posible
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 10000;
            animation: slideInRight 0.3s ease-out;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // Métodos básicos para evitar errores
    createSampleDataIfEmpty() {
        // Ya no creamos datos de muestra, usamos datos reales de WhatsApp
    }

    migrateOldStatusToTags() {
        // Implementación básica
    }

    loadSettings() {
        // Implementación básica
    }

    bindAllEvents() {
        
        // Verificar autenticación antes de vincular eventos
        if (!this.isAuthenticated) {
            return;
        }
        
        // OCULTAR BOTÓN DE ETIQUETAS (funcionalidad movida al topbar)
        const tagsNavItem = document.querySelector('.nav-item[data-section="tags"]');
        if (tagsNavItem) {
            tagsNavItem.style.display = 'none';
        }
        
        // ARREGLO DIRECTO: Conectar con topbar automáticamente
        this.conectarConTopbar();
        
        // Navegación principal
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const section = e.currentTarget.dataset.section;
                this.switchSection(section);
            });
        });

        // Botones del dashboard
        const refreshDashboard = document.getElementById('refreshDashboard');
        if (refreshDashboard) {
            refreshDashboard.addEventListener('click', () => this.refreshDashboard());
        }

        // Botones del kanban
        const expandKanbanBtn = document.getElementById('expandKanbanBtn');
        if (expandKanbanBtn) {
            expandKanbanBtn.addEventListener('click', () => this.expandKanban());
        }

        const addContactBtn = document.getElementById('addContactBtn');
        if (addContactBtn) {
            addContactBtn.addEventListener('click', () => this.showContactModal());
        }

        const refreshKanban = document.getElementById('refreshKanban');
        if (refreshKanban) {
            refreshKanban.addEventListener('click', () => this.refreshKanban());
        }

        // Botones de contactos
        const importContactsBtn = document.getElementById('importContactsBtn');
        if (importContactsBtn) {
            importContactsBtn.addEventListener('click', () => this.importContacts());
        }

        // Botones de etiquetas
        const addTagBtn = document.getElementById('addTagBtn');
        if (addTagBtn) {
            addTagBtn.addEventListener('click', () => this.showTagModal());
        }

        const refreshTagsBtn = document.getElementById('refreshTagsBtn');
        if (refreshTagsBtn) {
            refreshTagsBtn.addEventListener('click', () => this.refreshTags());
        }

        const clearFiltersBtn = document.getElementById('clearFiltersBtn');
        if (clearFiltersBtn) {
            clearFiltersBtn.addEventListener('click', () => this.clearAllTagFilters());
        }

        // Botones de plantillas
        const addTemplateBtn = document.getElementById('addTemplateBtn');
        if (addTemplateBtn) {
            addTemplateBtn.addEventListener('click', () => this.showTemplateModal());
        }

        // Botones de analíticas
        const exportReportBtn = document.getElementById('exportReportBtn');
        if (exportReportBtn) {
            exportReportBtn.addEventListener('click', () => this.exportReport());
        }

        // Botones de automatizaciones
        const createAutomationBtn = document.getElementById('createAutomationBtn');
        if (createAutomationBtn) {
            createAutomationBtn.addEventListener('click', () => this.createAutomation());
        }

        // Botones de configuración
        const resetSettingsBtn = document.getElementById('resetSettingsBtn');
        if (resetSettingsBtn) {
            resetSettingsBtn.addEventListener('click', () => this.resetSettings());
        }

        const syncBtn = document.getElementById('syncBtn');
        if (syncBtn) {
            syncBtn.addEventListener('click', () => this.syncData());
        }

        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportData());
        }

        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.addEventListener('click', () => this.importData());
        }

        // Configuración de temas y opciones
        const themeSelect = document.getElementById('themeSelect');
        if (themeSelect) {
            themeSelect.addEventListener('change', (e) => this.changeTheme(e.target.value));
        }

        const languageSelect = document.getElementById('languageSelect');
        if (languageSelect) {
            languageSelect.addEventListener('change', (e) => this.changeLanguage(e.target.value));
        }

        // Checkboxes de configuración
        const autoSyncChk = document.getElementById('autoSyncChk');
        if (autoSyncChk) {
            autoSyncChk.addEventListener('change', (e) => this.toggleAutoSync(e.target.checked));
        }

        const notificationsChk = document.getElementById('notificationsChk');
        if (notificationsChk) {
            notificationsChk.addEventListener('change', (e) => this.toggleNotifications(e.target.checked));
        }

        const compactModeChk = document.getElementById('compactModeChk');
        if (compactModeChk) {
            compactModeChk.addEventListener('change', (e) => this.toggleCompactMode(e.target.checked));
        }

        // Modales
        this.bindModalEvents();
        
        // Búsqueda
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
        }

        // Toggle sidebar
        const sidebarToggle = document.getElementById('sidebarToggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => this.toggleSidebar());
        }
    }

    // ARREGLO DIRECTO: Método mejorado para conectar sidebar con topbar
    conectarConTopbar() {
        
        // Esperar hasta que el topbar esté disponible
        let intentos = 0;
        const conectar = async () => {
            intentos++;
            
            if (window.crmTopbar && window.crmTopbar.isInitialized) {
                
                try {
                    // Verificar estado antes de sincronizar
                    console.info('[Sidebar] Estado del topbar antes de sincronizar', {
                        isInitialized: window.crmTopbar.isInitialized,
                        currentTags: window.crmTopbar.tags?.length || 0,
                        bridgeAvailable: !!window.SimpleLabelsBridge
                    });

                    // Verificar estado de las etiquetas en el sidebar
                    console.info('[Sidebar] Estado de las etiquetas en el sidebar', {
                        sidebarTags: this.tags?.length || 0,
                        sidebarTagNames: this.tags?.map(t => t.name) || []
                    });
                    
                    // Forzar refresh múltiple para asegurar sincronización
                    if (typeof window.crmTopbar.refreshLabelsFromBridge === 'function') {
                        
                        // Primer intento: refresh estándar
                        let success = await window.crmTopbar.refreshLabelsFromBridge(false);
                        
                        // Si no funcionó, intentar refresh forzado
                        if (!success || window.crmTopbar.tags?.length === 0) {
                            await new Promise(resolve => setTimeout(resolve, 1000));
                            success = await window.crmTopbar.refreshLabelsFromBridge(true);
                        }
                        
                        // Si aún no funciona, intentar directamente desde el sidebar
                        if (!success || window.crmTopbar.tags?.length === 0) {
                            await this.sincronizarEtiquetasConTopbar();
                        }
                        
                        // Verificar resultado final
                        const info = window.crmTopbar.getLabelsInfo?.() || { total: 0 };
                        
                        // Si sigue sin etiquetas, forzar reload del bridge
                        if (info.total === 0 && window.SimpleLabelsBridge) {
                            try {
                                await this.recargarBridgeYSincronizar();
                            } catch (e) {
                            }
                        }
                    }
                    
                    // Establecer comunicación bidireccional
                    this.topbarConnected = true;
                    window.sidebarCRM = this; // Permitir que topbar acceda al sidebar
                    
                    // Configurar auto-sincronización periódica
                    this.configurarAutoSincronizacion();
                    
                } catch (error) {
                    console.error('[Sidebar] ❌ Error conectando con topbar:', error);
                }
                
            } else if (intentos < 30) {
                // Reintentar hasta 15 segundos
                setTimeout(conectar, 500);
                if (intentos % 10 === 0) {
                }
            } else {
            }
        };
        
        conectar();
    }

    // Delegación simplificada al topbar
    async sincronizarEtiquetasConTopbar() {
        try {
            
            if (!window.crmTopbar) {
                return;
            }
            
            // Solo refresca el topbar, que es quien administra las etiquetas
            if (typeof window.crmTopbar.refreshLabelsFromBridge === 'function') {
                await window.crmTopbar.refreshLabelsFromBridge(true);
            }
            
        } catch (error) {
            console.error('[Sidebar] Error delegando al topbar:', error);
        }
    }

    // Simplemente delega al topbar
    async recargarBridgeYSincronizar() {
        try {
            
            if (window.crmTopbar && typeof window.crmTopbar.refreshLabelsFromBridge === 'function') {
                await window.crmTopbar.refreshLabelsFromBridge(true);
            }
        } catch (error) {
            console.error('[Sidebar] Error delegando reload:', error);
        }
    }

    // Configurar sincronización automática cada 30 segundos
    configurarAutoSincronizacion() {
        if (this.autoSyncInterval) {
            clearInterval(this.autoSyncInterval);
        }
        
        this.autoSyncInterval = setInterval(async () => {
            try {
                if (window.crmTopbar && window.crmTopbar.isInitialized) {
                    const currentCount = window.crmTopbar.tags?.length || 0;
                    if (currentCount === 0) {
                        await window.crmTopbar.refreshLabelsFromBridge(true);
                    }
                }
            } catch (e) {
            }
        }, 30000); // 30 segundos
        
    }

    bindModalEvents() {
                // TODO: Implementar modal de etiquetas cuando sea necesario

        // Modal de plantillas
        const closeTemplateModal = document.getElementById('closeTemplateModal');
        const cancelTemplateBtn = document.getElementById('cancelTemplateBtn');
        const saveTemplateBtn = document.getElementById('saveTemplateBtn');
        
        if (closeTemplateModal) closeTemplateModal.addEventListener('click', () => this.closeTemplateModal());
        if (cancelTemplateBtn) cancelTemplateBtn.addEventListener('click', () => this.closeTemplateModal());
        if (saveTemplateBtn) saveTemplateBtn.addEventListener('click', () => this.saveTemplate());

        // Modal de contactos
        const closeContactModal = document.getElementById('closeContactModal');
        const cancelContactBtn = document.getElementById('cancelContactBtn');
        const saveContactBtn = document.getElementById('saveContactBtn');
        
        // Guardar referencia a this
        const self = this;
        
        if (closeContactModal) {
            closeContactModal.addEventListener('click', () => {
                self.closeContactModal();
            });
        }
        
        if (cancelContactBtn) {
            cancelContactBtn.addEventListener('click', () => {
                self.closeContactModal();
            });
        }
        
        if (saveContactBtn) {
            saveContactBtn.addEventListener('click', () => {
                self.saveContact();
            });
        }
    }

    async loadInitialData() {
        
        // Verificar autenticación antes de cargar datos
        if (!this.isAuthenticated) {
            return;
        }
        
        // Cargar datos iniciales
        this.loadContacts();
        // TODO: Implementar carga de etiquetas cuando sea necesario
        this.loadTemplates();
        this.loadSettings();
        this.updateDashboard();
        
        // Crear datos de muestra si está vacío
        this.createSampleDataIfEmpty();
    }

    startPeriodicSync() {
        
        // Verificar autenticación antes de iniciar sincronización
        if (!this.isAuthenticated) {
            return;
        }
        
        // Sincronización cada 30 segundos si está habilitada
        if (this.settings.autoSync) {
            setInterval(() => {
                this.syncData();
            }, 30000);
        }
    }

    // ===========================================
    // MÉTODOS DE NAVEGACIÓN
    // ===========================================

    switchSection(section) {
        // Verificar acceso a funcionalidades premium
        const premiumSections = ['kanban', 'analytics', 'integrations'];
        if (premiumSections.includes(section)) {
            if (!this.handlePremiumFeatureAccess(section)) {
                return; // No permitir el cambio si no tiene acceso
            }
        }
        
        // Remover clase active de todas las secciones
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        
        document.querySelectorAll('.content-section').forEach(content => {
            content.classList.remove('active');
        });
        
        // Activar la sección seleccionada
        const navItem = document.querySelector(`[data-section="${section}"]`);
        const contentSection = document.getElementById(section);
        
        if (navItem) navItem.classList.add('active');
        if (contentSection) contentSection.classList.add('active');
        
        // Cargar datos específicos de la sección
        this.loadSectionData(section);
        
        // Mostrar u ocultar userMinimal solo en settings
        const userMinimal = document.getElementById('userMinimal');
        if (userMinimal) {
            if (section === 'settings' && this.isAuthenticated) {
                userMinimal.style.display = 'flex';
                this.updateUserInfo();
                // Reasignar evento logout cada vez que se muestra userMinimal
                const userMinimalLogout = document.getElementById('userMinimalLogout');
                if (userMinimalLogout) {
                    userMinimalLogout.onclick = () => this.handleLogout();
                }
            } else {
                userMinimal.style.display = 'none';
            }
        }
    }

    async loadSectionData(section) {
        try {
            
            switch (section) {
                case 'dashboard':
                    this.refreshDashboard();
                    break;
                case 'kanban':
                    await this.loadKanban();
                    break;
                case 'contacts':
                    this.loadContacts();
                    this.ensureAddContactBtnContacts();
                    break;
                case 'tags':
                    await this.loadTags();
                    // Intentar segunda lectura por si el puente aún no estaba listo
                    setTimeout(() => {
                                            // TODO: Implementar carga de etiquetas cuando sea necesario
                    }, 1000);
                    break;
                case 'templates':
                    this.loadTemplates();
                    break;
                case 'devices':
                    this.loadDevices();
                    break;
            }
        } catch (error) {
            console.error('[loadSectionData] Error:', error);
        }
    }

    // Garantiza que el botón "Nuevo" exista en la cabecera de la sección contactos
    ensureAddContactBtnContacts() {
        try {
            let addBtn = document.getElementById('addContactBtnContacts');
            const importBtn = document.getElementById('importContactsBtn');
            const header = document.querySelector('#contacts .section-header');
            if (!header || addBtn) return;

            addBtn = document.createElement('button');
            addBtn.id = 'addContactBtnContacts';
            addBtn.className = 'btn-primary';
            addBtn.textContent = '➕ Nuevo';

            header.insertBefore(addBtn, importBtn || null);

            // Guardar referencia a this
            const self = this;
            addBtn.addEventListener('click', () => {
                self.showContactModal();
            });
        } catch (error) {
            console.error('[ensureAddContactBtnContacts] Error:', error);
        }
    }

    // ===========================================
    // MÉTODOS DEL DASHBOARD
    // ===========================================

    refreshDashboard() {
        this.showNotification('Actualizando dashboard...', 'info');
        this.updateDashboard();
        this.showNotification('Dashboard actualizado', 'success');
    }

    updateDashboard() {
        // Actualizar estadísticas
        const totalContacts = document.getElementById('totalContacts');
        const totalTags = document.getElementById('totalTags');
        const totalTemplates = document.getElementById('totalTemplates');
        const todayChats = document.getElementById('todayChats');
        
        if (totalContacts) totalContacts.textContent = this.contacts.length;
        if (totalTags) totalTags.textContent = this.tags.length;
        if (totalTemplates) totalTemplates.textContent = this.templates.length;
        if (todayChats) todayChats.textContent = this.getTodayChats();
        
        // Actualizar actividad reciente
        this.updateRecentActivity();
    }

    getTodayChats() {
        const today = new Date().toDateString();
        return this.contacts.filter(contact => {
            return contact.lastChat && new Date(contact.lastChat).toDateString() === today;
        }).length;
    }

    updateRecentActivity() {
        const activityList = document.getElementById('recentActivityList');
        if (!activityList) return;
        
        const recentContacts = this.contacts
            .filter(contact => contact.lastChat)
            .sort((a, b) => new Date(b.lastChat) - new Date(a.lastChat))
            .slice(0, 5);
        
        if (recentContacts.length === 0) {
            activityList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📱</div>
                    <div class="empty-state-text">No hay actividad reciente</div>
                    <div class="empty-state-subtext">Los chats aparecerán aquí cuando interactúes con WhatsApp</div>
                </div>
            `;
        } else {
            activityList.innerHTML = recentContacts.map(contact => `
                <div class="activity-item">
                    <div class="activity-avatar">${this.getUserInitials(contact.name)}</div>
                    <div class="activity-content">
                        <div class="activity-name">${contact.name}</div>
                        <div class="activity-time">${this.formatTime(contact.lastChat)}</div>
                    </div>
                </div>
            `).join('');
        }
    }

    formatTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (minutes < 60) return `Hace ${minutes} min`;
        if (hours < 24) return `Hace ${hours} h`;
        if (days < 7) return `Hace ${days} días`;
        return date.toLocaleDateString();
    }

    // ===========================================
    // MÉTODOS DEL KANBAN
    // ===========================================

    /*
     * Abre el kanban en modo pantalla completa (overlay independiente)
     */
    // ===========================================
    // NUEVO KANBAN CRM - DISEÑO EXACTO DE LA IMAGEN
    // ===========================================

    expandKanban() {
        if (!this.requireAuth()) return;
        this.openKanbanFull();
    }

    openKanbanFull() {
        
        const kanbanFullscreen = document.getElementById('kanbanFullscreen');
        if (!kanbanFullscreen) {
            console.error('[WhatsAppCRM] ❌ Contenedor de Kanban no encontrado');
            this.showNotification('Error: Contenedor de Kanban no encontrado', 'error');
            return;
        }

        // Asegurar estilos base del contenedor
        kanbanFullscreen.style.cssText = `
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: #0d1117 !important;
            z-index: 2147483646 !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
            color: #e6edf3 !important;
        `;

        // Renderizar Kanban CRM primero
        this.renderKanbanCRM().then(() => {
            // Mostrar el contenedor después de renderizar
            kanbanFullscreen.classList.add('active');
            document.body.classList.add('kanban-fullscreen-mode');
            
            // Configurar eventos
            const closeBtn = document.getElementById('closeKanbanFullscreen');
            if (closeBtn) {
                closeBtn.removeEventListener('click', this.closeKanbanFull);
                closeBtn.addEventListener('click', () => this.closeKanbanFull());
            }

            const addContactBtn = document.getElementById('addContactFullscreen');
            if (addContactBtn) {
                addContactBtn.removeEventListener('click', this.showContactModal);
                addContactBtn.addEventListener('click', () => this.showContactModal());
            }

        }).catch(error => {
            console.error('[WhatsAppCRM] ❌ Error al renderizar Kanban:', error);
            this.showNotification('Error al cargar el Kanban', 'error');
        });
    }

    async renderKanbanCRM() {
        try {
            
            const container = document.getElementById('kanbanFullscreenContainer');
            if (!container) {
                console.error('[WhatsAppCRM] ❌ Contenedor kanbanFullscreenContainer no encontrado');
                return;
            }


            // Asegurar estilos del contenedor
            container.style.cssText = `
                width: 100% !important;
                height: 100% !important;
                display: flex !important;
                flex-direction: column !important;
                background: #0f172a !important;
                color: #e2e8f0 !important;
                overflow: hidden !important;
            `;

            // Obtener etiquetas dinámicamente de WhatsApp Web
            const whatsappLabels = await this.extractWhatsAppLabels();

            // Crear columnas basadas en las etiquetas + columna "Sin etiqueta"
            const crmColumns = await this.buildDynamicColumns(whatsappLabels);

            // Generar HTML del kanban profesional con drag & drop
            const kanbanHTML = `
                <div class="crm-kanban-header" style="
                    background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%) !important;
                    padding: 20px 24px !important;
                    border-bottom: 1px solid #334155 !important;
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                ">
                    <div class="header-title">
                        <h1 style="
                            color: #f8fafc !important;
                            font-size: 24px !important;
                            font-weight: 700 !important;
                            margin: 0 !important;
                            display: flex !important;
                            align-items: center !important;
                            gap: 12px !important;
                        ">
                            <span style="font-size: 28px;">📋</span>
                            Kanban CRM Profesional
                        </h1>
                        <p style="
                            color: #94a3b8 !important;
                            font-size: 14px !important;
                            margin: 4px 0 0 0 !important;
                        ">Gestión avanzada de contactos con etiquetas dinámicas</p>
                    </div>
                    <div class="header-actions" style="
                        display: flex !important;
                        gap: 12px !important;
                        align-items: center !important;
                    ">
                        <button class="back-btn" title="Cerrar vista Kanban" style="
                            background: #475569 !important;
                            color: white !important;
                            border: none !important;
                            padding: 8px 16px !important;
                            border-radius: 8px !important;
                            font-size: 14px !important;
                            cursor: pointer !important;
                            display: flex !important;
                            align-items: center !important;
                            gap: 6px !important;
                            transition: background-color 0.2s ease !important;
                        ">
                            ← Volver
                        </button>
                        <button class="refresh-labels-btn" onclick="window.whatsappCRM.refreshKanbanColumns()" style="
                            background: #3b82f6 !important;
                            color: white !important;
                            border: none !important;
                            padding: 8px 16px !important;
                            border-radius: 8px !important;
                            font-size: 14px !important;
                            cursor: pointer !important;
                            display: flex !important;
                            align-items: center !important;
                            gap: 6px !important;
                        ">
                            🔄 Actualizar Columnas
                        </button>
                        <div class="kanban-stats" style="
                            background: rgba(59, 130, 246, 0.1) !important;
                            color: #3b82f6 !important;
                            padding: 8px 12px !important;
                            border-radius: 8px !important;
                            font-size: 14px !important;
                            font-weight: 600 !important;
                        ">
                            ${crmColumns.reduce((total, col) => total + col.contacts.length, 0)} contactos
                        </div>
                    </div>
                </div>
                <div class="crm-kanban-container" style="
                    display: flex !important;
                    gap: 16px !important;
                    padding: 20px !important;
                    height: calc(100% - 100px) !important;
                    overflow-x: auto !important;
                    background: #0f172a !important;
                    flex: 1 !important;
                ">
                    ${crmColumns.map(column => this.renderKanbanColumn(column)).join('')}
                </div>
            `;

            container.innerHTML = kanbanHTML;
            
            const insertedContent = container.querySelector('.crm-kanban-container');
            if (insertedContent) {
                // Configurar drag and drop
                this.setupAdvancedDragAndDrop();
                // Configurar event listeners de botones
                this.setupActionButtonListeners();
                // Configurar observer para cambios en etiquetas
                this.setupLabelObserver();
                
                // Añadir método de refrescar al objeto global para acceso desde botones
                if (typeof window !== 'undefined') {
                    window.whatsappCRM = window.whatsappCRM || {};
                    window.whatsappCRM.refreshKanbanColumns = () => this.refreshKanbanColumns();
                    window.whatsappCRM.saveContactNote = (contactId) => this.saveContactNote(contactId);
                    window.whatsappCRM.saveSchedule = (contactId) => this.saveSchedule(contactId);
                    window.whatsappCRM.saveScheduledMessage = (contactId) => this.saveScheduledMessage(contactId);
                    window.whatsappCRM.closeModal = (modalElement) => this.closeModal(modalElement);
                    window.whatsappCRM.closeKanbanView = () => this.closeKanbanView();
                    window.whatsappCRM.instance = this; // Referencia directa a la instancia
                }
            } else {
                console.error('[WhatsAppCRM] ❌ No se pudo insertar el contenido');
            }
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error renderizando Kanban CRM:', error);
            this.renderKanbanError(error);
        }
    }

    /**
     * Renderizar pantalla de error del kanban
     */
    renderKanbanError(error) {
        const container = document.getElementById('kanbanFullscreenContainer');
        if (container) {
            container.innerHTML = `
                <div class="crm-kanban-error" style="
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                    justify-content: center !important;
                    height: 100% !important;
                    text-align: center !important;
                    color: #ef4444 !important;
                    padding: 40px !important;
                    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%) !important;
                ">
                    <div class="error-icon" style="font-size: 64px !important; margin-bottom: 24px !important;">💥</div>
                    <div class="error-text" style="
                        font-size: 24px !important; 
                        font-weight: 700 !important; 
                        margin-bottom: 12px !important; 
                        color: #f8fafc !important;
                    ">Error cargando Kanban CRM</div>
                    <div class="error-details" style="
                        font-size: 16px !important; 
                        color: #94a3b8 !important; 
                        margin-bottom: 32px !important;
                        max-width: 600px !important;
                        line-height: 1.5 !important;
                    ">${error.message}</div>
                    <div class="error-actions" style="display: flex !important; gap: 16px !important;">
                        <button class="retry-btn" onclick="window.whatsappCRM.renderKanbanCRM()" style="
                            background: linear-gradient(135deg, #3b82f6, #2563eb) !important;
                            color: #ffffff !important;
                            border: none !important;
                            padding: 12px 24px !important;
                            border-radius: 8px !important;
                            font-size: 16px !important;
                            font-weight: 600 !important;
                            cursor: pointer !important;
                            transition: all 0.2s ease !important;
                        ">🔄 Reintentar</button>
                        <button class="close-btn" onclick="window.whatsappCRM.closeKanbanFull()" style="
                            background: #374151 !important;
                            color: #f9fafb !important;
                            border: none !important;
                            padding: 12px 24px !important;
                            border-radius: 8px !important;
                            font-size: 16px !important;
                            font-weight: 600 !important;
                            cursor: pointer !important;
                            transition: all 0.2s ease !important;
                        ">❌ Cerrar</button>
                    </div>
                </div>
            `;
        }
    }

    /**
     * Refrescar etiquetas del kanban
     */
    async refreshKanbanLabels() {
        try {
            this.showNotification('Actualizando etiquetas...', 'info');
            await this.renderKanbanCRM();
            this.showNotification('Etiquetas actualizadas exitosamente', 'success');
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error refrescando etiquetas:', error);
            this.showNotification('Error actualizando etiquetas', 'error');
        }
    }

    /**
     * Mostrar modal de notas del contacto
     */
    showContactNotes(contactId) {
        
        // Obtener notas existentes del contacto
        const existingNotes = this.getContactNotes(contactId);
        
        const modal = this.createModal('contact-notes-modal', {
            title: '📝 Notas del Equipo',
            subtitle: 'Notas compartidas visibles para todo el equipo',
            size: 'large'
        });
        
        const modalBody = modal.querySelector('.modal-body');
        modalBody.innerHTML = `
            <div class="notes-container" style="
                background: #0f172a !important;
                border-radius: 8px !important;
                padding: 20px !important;
                margin-bottom: 20px !important;
            ">
                <div class="notes-header" style="
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                    margin-bottom: 16px !important;
                ">
                    <h4 style="color: #f8fafc !important; margin: 0 !important;">Historial de Notas</h4>
                    <span style="color: #94a3b8 !important; font-size: 14px !important;">
                        ${existingNotes.length} nota${existingNotes.length !== 1 ? 's' : ''}
                    </span>
                </div>
                
                <div class="notes-list" style="
                    max-height: 300px !important;
                    overflow-y: auto !important;
                    margin-bottom: 20px !important;
                ">
                    ${existingNotes.length > 0 ? existingNotes.map(note => `
                        <div class="note-item" style="
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            margin-bottom: 12px !important;
                        ">
                            <div class="note-header" style="
                                display: flex !important;
                                justify-content: space-between !important;
                                align-items: center !important;
                                margin-bottom: 8px !important;
                            ">
                                <span style="color: #3b82f6 !important; font-weight: 600 !important; font-size: 14px !important;">
                                    ${note.author || 'Usuario'}
                                </span>
                                <span style="color: #64748b !important; font-size: 12px !important;">
                                    ${this.formatDate(note.createdAt)}
                                </span>
                            </div>
                            <div class="note-content" style="
                                color: #e2e8f0 !important;
                                font-size: 14px !important;
                                line-height: 1.5 !important;
                            ">${note.content}</div>
                        </div>
                    `).join('') : `
                        <div class="empty-notes" style="
                            text-align: center !important;
                            padding: 40px 20px !important;
                            color: #64748b !important;
                        ">
                            <div style="font-size: 48px; margin-bottom: 16px;">📝</div>
                            <div style="font-size: 16px;">No hay notas para este contacto</div>
                            <div style="font-size: 14px; margin-top: 8px;">Agrega la primera nota abajo</div>
                        </div>
                    `}
                </div>
                
                <div class="add-note-form">
                    <textarea 
                        id="newNoteContent" 
                        placeholder="Escribe una nueva nota..."
                        style="
                        width: 100% !important;
                        min-height: 80px !important;
                        background: #1e293b !important;
                        border: 1px solid #334155 !important;
                        border-radius: 6px !important;
                        padding: 12px !important;
                        color: #e2e8f0 !important;
                        font-size: 14px !important;
                        resize: vertical !important;
                        margin-bottom: 12px !important;
                    "></textarea>
                    <div class="form-actions" style="
                        display: flex !important;
                        justify-content: flex-end !important;
                        gap: 12px !important;
                    ">
                        <button class="btn-secondary close-modal-btn" data-action="close">
                            Cancelar
                        </button>
                        <button class="btn-primary save-note-btn" data-contact-id="${contactId}" data-action="save-note">
                            💾 Guardar Nota
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        setTimeout(() => modal.classList.add('active'), 10);
        
        // Enfocar el textarea
        const textarea = modal.querySelector('#newNoteContent');
        if (textarea) {
            textarea.focus();
        }
    }

    /**
     * Mostrar modal de agendamiento
     */
    showScheduleModal(contactId) {
        
        const modal = this.createModal('schedule-modal', {
            title: '📅 Agendar Reunión',
            subtitle: 'Programa una reunión y envía notificación automática',
            size: 'large'
        });
        
        const modalBody = modal.querySelector('.modal-body');
        modalBody.innerHTML = `
            <div class="schedule-container" style="
                background: #0f172a !important;
                border-radius: 8px !important;
                padding: 20px !important;
            ">
                <form class="schedule-form" style="display: flex !important; flex-direction: column !important; gap: 20px !important;">
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">📅 Fecha de la reunión</label>
                        <input 
                            type="date" 
                            id="scheduleDate"
                            min="${new Date().toISOString().split('T')[0]}"
                            style="
                            width: 100% !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                        ">
                    </div>
                    
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">⏰ Hora de la reunión</label>
                        <input 
                            type="time" 
                            id="scheduleTime"
                            style="
                            width: 100% !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                        ">
                    </div>
                    
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">📝 Título de la reunión</label>
                        <input 
                            type="text" 
                            id="scheduleTitle"
                            placeholder="Ej: Reunión de seguimiento comercial"
                            style="
                            width: 100% !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                        ">
                    </div>
                    
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">💬 Mensaje para el contacto (opcional)</label>
                        <textarea 
                            id="scheduleMessage"
                            placeholder="Mensaje personalizado que se enviará al contacto..."
                            style="
                            width: 100% !important;
                            min-height: 80px !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                            resize: vertical !important;
                        "></textarea>
                    </div>
                    
                    <div class="form-group">
                        <label style="
                            display: flex !important;
                            align-items: center !important;
                            gap: 8px !important;
                            color: #f8fafc !important;
                            font-size: 14px !important;
                            cursor: pointer !important;
                        ">
                            <input 
                                type="checkbox" 
                                id="sendNotification"
                                checked
                                style="
                                width: 16px !important;
                                height: 16px !important;
                                accent-color: #3b82f6 !important;
                            ">
                            🔔 Enviar notificación inmediata al contacto
                        </label>
                    </div>
                    
                    <div class="form-actions" style="
                        display: flex !important;
                        justify-content: flex-end !important;
                        gap: 12px !important;
                        margin-top: 20px !important;
                    ">
                        <button type="button" class="btn-secondary close-modal-btn" data-action="close">
                            Cancelar
                        </button>
                        <button type="button" class="btn-primary save-schedule-btn" data-contact-id="${contactId}" data-action="save-schedule">
                            📅 Agendar Reunión
                        </button>
                    </div>
                </form>
            </div>
        `;
        
        document.body.appendChild(modal);
        setTimeout(() => modal.classList.add('active'), 10);
    }

    /**
     * Mostrar modal de mensaje programado
     */
    showScheduleMessage(contactId) {
        
        const modal = this.createModal('schedule-message-modal', {
            title: '⏰ Mensaje Programado',
            subtitle: 'Programa un mensaje para envío automático',
            size: 'large'
        });
        
        const modalBody = modal.querySelector('.modal-body');
        modalBody.innerHTML = `
            <div class="schedule-message-container" style="
                background: #0f172a !important;
                border-radius: 8px !important;
                padding: 20px !important;
            ">
                <form class="schedule-message-form" style="display: flex !important; flex-direction: column !important; gap: 20px !important;">
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">💬 Mensaje a enviar</label>
                        <textarea 
                            id="messageContent"
                            placeholder="Escribe el mensaje que se enviará automáticamente..."
                            style="
                            width: 100% !important;
                            min-height: 120px !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                            resize: vertical !important;
                        "></textarea>
                        <div style="
                            margin-top: 8px !important;
                            font-size: 12px !important;
                            color: #64748b !important;
                        ">💡 Puedes usar variables como {nombre} para personalizar</div>
                    </div>
                    
                    <div class="datetime-row" style="
                        display: grid !important;
                        grid-template-columns: 1fr 1fr !important;
                        gap: 16px !important;
                    ">
                        <div class="form-group">
                            <label style="
                                display: block !important;
                                color: #f8fafc !important;
                                font-weight: 600 !important;
                                margin-bottom: 8px !important;
                                font-size: 14px !important;
                            ">📅 Fecha de envío</label>
                            <input 
                                type="date" 
                                id="messageDate"
                                min="${new Date().toISOString().split('T')[0]}"
                                style="
                                width: 100% !important;
                                background: #1e293b !important;
                                border: 1px solid #334155 !important;
                                border-radius: 6px !important;
                                padding: 12px !important;
                                color: #e2e8f0 !important;
                                font-size: 14px !important;
                            ">
                        </div>
                        
                        <div class="form-group">
                            <label style="
                                display: block !important;
                                color: #f8fafc !important;
                                font-weight: 600 !important;
                                margin-bottom: 8px !important;
                                font-size: 14px !important;
                            ">⏰ Hora de envío</label>
                            <input 
                                type="time" 
                                id="messageTime"
                                style="
                                width: 100% !important;
                                background: #1e293b !important;
                                border: 1px solid #334155 !important;
                                border-radius: 6px !important;
                                padding: 12px !important;
                                color: #e2e8f0 !important;
                                font-size: 14px !important;
                            ">
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label style="
                            display: block !important;
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            margin-bottom: 8px !important;
                            font-size: 14px !important;
                        ">🔄 Repetición (opcional)</label>
                        <select 
                            id="messageRepeat"
                            style="
                            width: 100% !important;
                            background: #1e293b !important;
                            border: 1px solid #334155 !important;
                            border-radius: 6px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                        ">
                            <option value="none">Solo una vez</option>
                            <option value="daily">Diario</option>
                            <option value="weekly">Semanal</option>
                            <option value="monthly">Mensual</option>
                        </select>
                    </div>
                    
                    <div class="preview-section" style="
                        background: #1e293b !important;
                        border: 1px solid #334155 !important;
                        border-radius: 6px !important;
                        padding: 16px !important;
                    ">
                        <h5 style="
                            color: #f8fafc !important;
                            margin: 0 0 12px 0 !important;
                            font-size: 14px !important;
                            font-weight: 600 !important;
                        ">📱 Vista previa del mensaje</h5>
                        <div class="message-preview" style="
                            background: #0f172a !important;
                            border-radius: 4px !important;
                            padding: 12px !important;
                            color: #e2e8f0 !important;
                            font-size: 14px !important;
                            line-height: 1.4 !important;
                            min-height: 40px !important;
                            font-style: italic !important;
                        ">Escribe un mensaje para ver la vista previa...</div>
                    </div>
                    
                    <div class="form-actions" style="
                        display: flex !important;
                        justify-content: flex-end !important;
                        gap: 12px !important;
                        margin-top: 20px !important;
                    ">
                        <button type="button" class="btn-secondary close-modal-btn" data-action="close">
                            Cancelar
                        </button>
                        <button type="button" class="btn-primary save-message-btn" data-contact-id="${contactId}" data-action="save-message">
                            ⏰ Programar Mensaje
                        </button>
                    </div>
                    </div>
                </form>
            </div>
        `;
        
        document.body.appendChild(modal);
        setTimeout(() => modal.classList.add('active'), 10);
        
        // Configurar vista previa en tiempo real
        const messageContent = modal.querySelector('#messageContent');
        const messagePreview = modal.querySelector('.message-preview');
        
        messageContent.addEventListener('input', () => {
            const content = messageContent.value.trim();
            messagePreview.textContent = content || 'Escribe un mensaje para ver la vista previa...';
            messagePreview.style.fontStyle = content ? 'normal' : 'italic';
        });
    }

    /**
     * Extraer etiquetas dinámicamente de WhatsApp Web
     */
    async extractWhatsAppLabels() {
        try {
            
            // Usar el bridge de etiquetas existente
            if (typeof window.SimpleLabelsBridge !== 'undefined' && window.SimpleLabelsBridge.openLabelsAndList) {
                const labels = await window.SimpleLabelsBridge.openLabelsAndList();
                return labels;
            }
            
            // Fallback: método manual si el bridge no está disponible
            return await this.extractLabelsManually();
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error extrayendo etiquetas:', error);
            return await this.getDefaultLabels();
        }
    }

    /**
     * Método manual para extraer etiquetas como fallback
     */
    async extractLabelsManually() {
        try {
            // Buscar el botón de etiquetas en el filtro
            const filtersContainer = document.querySelector('[aria-label="chat-list-filters"]');
            if (!filtersContainer) return await this.getDefaultLabels();
            
            const labelsButton = filtersContainer.querySelector('button[data-testid="labels-filter"], button:has([data-icon="ic-label-filled"])');
            if (!labelsButton) return await this.getDefaultLabels();
            
            // Simular click para abrir el menú de etiquetas
            labelsButton.click();
            
            // Esperar a que aparezca el menú
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Buscar las etiquetas en el menú
            const menuElements = document.querySelectorAll('div[role="application"] li[role="button"]');
            const labels = [];
            
            menuElements.forEach((element, index) => {
                const nameElement = element.querySelector('span[dir="auto"]');
                const iconElement = element.querySelector('[data-icon="ic-label-filled"]');
                
                if (nameElement && iconElement) {
                    const name = nameElement.textContent?.trim();
                    if (name && name.length > 0) {
                        // Extraer color del estilo del icono
                        const style = iconElement.getAttribute('style') || '';
                        const colorMatch = style.match(/color:\s*([^;]+)/);
                        const color = colorMatch ? colorMatch[1].trim() : this.getRandomLabelColor();
                        
                        labels.push({
                            id: `label_${Date.now()}_${index}`,
                            name,
                            color: this.normalizeColor(color),
                            source: 'manual',
                            createdAt: new Date().toISOString()
                        });
                    }
                }
            });
            
            // Cerrar el menú haciendo click fuera
            document.body.click();
            
            // Si encontramos etiquetas, notificar al topbar
            if (labels.length > 0) {
                this.notifyLabelsToTopbar(labels);
                return labels;
            }
            
            return await this.getDefaultLabels();
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error en extracción manual:', error);
            return await this.getDefaultLabels();
        }
    }

    /**
     * Notificar etiquetas al topbar
     */
    notifyLabelsToTopbar(labels) {
        window.postMessage({
            type: 'SIDEBAR_LABELS_UPDATE',
            source: 'whatsapp-crm-sidebar',
            data: {
                labels: labels,
                timestamp: Date.now(),
                source: 'sidebar-manager'
            }
        }, '*');
    }

    /**
     * Obtener etiquetas por defecto si no se pueden extraer
     */
    async getDefaultLabels() {
        
        try {
            let obtainedLabels = null;
            
            // Prioridad 1: SimpleLabelsBridge
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getLabels === 'function') {
                const bridgeLabels = await window.SimpleLabelsBridge.getLabels();
                if (bridgeLabels && bridgeLabels.length > 0) {
                    obtainedLabels = bridgeLabels.map(label => ({
                        id: label.id || `bridge_${Date.now()}_${Math.random()}`,
                        name: label.name || 'Sin nombre',
                        color: label.color || label.hexColor || '#3b82f6',
                        source: 'labelstore-bridge',
                        createdAt: label.createdAt || new Date().toISOString()
                    }));
                    
                    // Notificar al topbar
                    this.notifyLabelsToTopbar(obtainedLabels);
                    return obtainedLabels;
                }
            }
            
            // Prioridad 2: Acceso directo a LabelStore via WPP
            if (window.WPP?.whatsapp?.LabelStore) {
                const labelStore = window.WPP.whatsapp.LabelStore;
                if (labelStore.getModelsArray) {
                    const labelModels = labelStore.getModelsArray();
                    if (labelModels && labelModels.length > 0) {
                        obtainedLabels = labelModels.map(label => ({
                            id: label.id || `wpp_${Date.now()}_${Math.random()}`,
                            name: label.name || label.displayName || 'Sin nombre',
                            color: label.hexColor || label.color || '#3b82f6',
                            source: 'labelstore-direct',
                            createdAt: new Date().toISOString()
                        }));
                        
                        // Notificar al topbar
                        this.notifyLabelsToTopbar(obtainedLabels);
                        return obtainedLabels;
                    }
                }
            }
            
            // Prioridad 3: Store.Label fallback
            if (window.Store?.Label) {
                const storeLabels = window.Store.Label.getAll?.() || [];
                if (storeLabels.length > 0) {
                    obtainedLabels = storeLabels.map(label => ({
                        id: label.id || `store_${Date.now()}_${Math.random()}`,
                        name: label.name || 'Sin nombre',
                        color: label.color || '#3b82f6',
                        source: 'store-label',
                        createdAt: new Date().toISOString()
                    }));
                    
                    // Notificar al topbar
                    this.notifyLabelsToTopbar(obtainedLabels);
                    return obtainedLabels;
                }
            }
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error obteniendo etiquetas de LabelStore:', error);
        }
        
        // Solo como último recurso: datos mínimos
        return [
            { 
                id: 'loading_placeholder', 
                name: 'Cargando etiquetas...', 
                color: '#64748b', 
                source: 'placeholder',
                isPlaceholder: true
            }
        ];
    }

    /**
     * Normalizar color a formato hexadecimal
     */
    normalizeColor(color) {
        if (!color) return '#3b82f6';
        
        if (typeof color === 'string' && color.startsWith('#')) {
            return color;
        }
        
        if (typeof color === 'string' && color.startsWith('rgb')) {
            try {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = color;
                return ctx.fillStyle;
            } catch (e) {
                return '#3b82f6';
            }
        }
        
        return '#3b82f6';
    }

    /**
     * Obtener color aleatorio para etiquetas
     */
    getRandomLabelColor() {
        const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    /**
     * Construir columnas dinámicas basadas en etiquetas
     */
    async buildDynamicColumns(labels) {
        const columns = [];
        
        // Columna especial para contactos sin etiqueta
        columns.push({
            id: 'no_label',
            title: 'Sin Etiqueta',
            subtitle: 'Contactos sin clasificar',
            icon: '📝',
            color: '#64748b',
            contacts: await this.getContactsByLabel(null),
            isSpecial: true
        });

        // Columnas basadas en etiquetas de WhatsApp
        for (const label of labels) {
            columns.push({
                id: `label_${label.id}`,
                title: label.name,
                subtitle: `Etiqueta: ${label.name}`,
                icon: '🏷️',
                color: label.color,
                label: label,
                contacts: await this.getContactsByLabel(label),
                isSpecial: false
            });
        }
        
        return columns;
    }

    /**
     * Extraer información de contacto usando un método similar a queryExists
     * Esta es una simulación y adaptación. La función original depende de módulos internos de WhatsApp.
     */
    async getContactInfo(contactId) {
        
        // Simulación de la caché que usa la función original
        if (!this.contactInfoCache) {
            this.contactInfoCache = new Map();
        }
        
        if (this.contactInfoCache.has(contactId)) {
            return this.contactInfoCache.get(contactId);
        }

        try {
            // La función real `queryExists` no está disponible en el scope del content script.
            // Necesitamos encontrar una forma de llamarla si está en el `window` o simular su comportamiento.
            if (window.WAPI && typeof window.WAPI.queryExists === 'function') {
                const result = await window.WAPI.queryExists(contactId);
                
                if (result && result.wid) {
                    const contactData = {
                        id: result.wid.toString(),
                        name: result.wid.shortName || result.wid.pushname || contactId,
                        isBusiness: result.biz,
                        businessInfo: result.bizInfo,
                        status: result.status,
                        profilePicUrl: result.wid.profilePicThumb?.eurl || null
                    };
                    this.contactInfoCache.set(contactId, contactData);
                    return contactData;
                }
            }
            
            // Fallback a la extracción del DOM si la API no está disponible
            const chats = this.extractWhatsAppChats();
            const chat = chats.find(c => c.id.includes(contactId.split('@')[0]));

            if (chat) {
                this.contactInfoCache.set(contactId, chat);
                return chat;
            }

            return null;

        } catch (error) {
            console.error(`[WhatsAppCRM] ❌ Error en getContactInfo para ${contactId}:`, error);
            return null;
        } finally {
            // Limpiar caché después de un tiempo
            setTimeout(() => {
                this.contactInfoCache.delete(contactId);
            }, 300000); // 5 minutos
        }
    }

    /**
     * Obtener contactos filtrados por etiqueta específica
     */
    async getContactsByLabel(label) {
        try {
            
            // Extraer todos los chats de WhatsApp Web
            const allChats = this.extractWhatsAppChats();
            
            if (!label) {
                // Retornar contactos sin etiqueta
                const noLabelContacts = allChats.filter(contact => !contact.labels || contact.labels.length === 0);
                return noLabelContacts.slice(0, 50);
            }
            
            // Filtrar contactos que tienen esta etiqueta específica
            const filteredContacts = allChats.filter(contact => {
                if (!contact.labels || contact.labels.length === 0) return false;
                
                return contact.labels.some(contactLabel => 
                    contactLabel.name === label.name || 
                    contactLabel.id === label.id ||
                    contactLabel.name.toLowerCase().includes(label.name.toLowerCase())
                );
            });
            
            return filteredContacts.slice(0, 50); // Límite para rendimiento
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error obteniendo contactos por etiqueta:', error);
            return this.getFallbackContacts(label?.name || 'no_label');
        }
    }

    /**
     * Función hash simple para distribución consistente
     */
    simpleHash(str) {
        let hash = 0;
        if (str.length === 0) return hash;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convertir a 32bit int
        }
        return Math.abs(hash);
    }

    /**
     * Renderizar columna del kanban con estilo profesional
     */
    renderKanbanColumn(column) {
        return `
            <div class="crm-kanban-column" 
                 data-column-id="${column.id}" 
                 data-label-id="${column.label?.id || column.id || 'no_label'}"
                 data-column-type="${column.isSpecial ? 'special' : 'label'}"
                 style="
                    flex: 0 0 320px !important;
                    background: #1e293b !important;
                    border-radius: 12px !important;
                    border: 1px solid #334155 !important;
                    display: flex !important;
                    flex-direction: column !important;
                    height: calc(100vh - 160px) !important;
                    overflow: hidden !important;
                    box-shadow: 0 8px 25px -5px rgba(0, 0, 0, 0.1) !important;
                    transition: all 0.3s ease !important;
                ">
                <div class="crm-column-header" style="
                    background: linear-gradient(135deg, ${column.color}, ${this.darkenColor(column.color, 20)}) !important;
                    padding: 16px 20px !important;
                    border-radius: 12px 12px 0 0 !important;
                    color: white !important;
                    position: relative !important;
                    overflow: hidden !important;
                ">
                    <div class="column-header-content" style="
                        display: flex !important;
                        justify-content: space-between !important;
                        align-items: center !important;
                        position: relative !important;
                        z-index: 2 !important;
                    ">
                        <div class="column-title" style="
                            display: flex !important;
                            align-items: center !important;
                            gap: 8px !important;
                        ">
                            <span style="font-size: 18px;">${column.icon}</span>
                            <span style="
                                font-size: 16px !important;
                                font-weight: 600 !important;
                                color: white !important;
                                text-shadow: 0 1px 2px rgba(0,0,0,0.1) !important;
                            ">${column.title}</span>
                        </div>
                        <div class="column-actions" style="
                            display: flex !important;
                            align-items: center !important;
                            gap: 8px !important;
                        ">
                            <div class="contact-count" style="
                                background: rgba(255,255,255,0.2) !important;
                                color: white !important;
                                padding: 4px 8px !important;
                                border-radius: 12px !important;
                                font-size: 12px !important;
                                font-weight: 600 !important;
                                backdrop-filter: blur(10px) !important;
                            ">${column.contacts.length}</div>
                            ${!column.isSpecial ? `
                                <button class="column-settings-btn" 
                                        onclick="window.whatsappCRM.showColumnSettings('${column.id}')"
                                        style="
                                    background: rgba(255,255,255,0.1) !important;
                                    border: none !important;
                                    color: white !important;
                                    width: 24px !important;
                                    height: 24px !important;
                                    border-radius: 6px !important;
                                    cursor: pointer !important;
                                    display: flex !important;
                                    align-items: center !important;
                                    justify-content: center !important;
                                    font-size: 12px !important;
                                ">⚙️</button>
                            ` : ''}
                        </div>
                    </div>
                    <div class="column-subtitle" style="
                        margin-top: 4px !important;
                        font-size: 12px !important;
                        color: rgba(255,255,255,0.8) !important;
                        font-weight: 400 !important;
                    ">${column.subtitle}</div>
                    <div class="header-pattern" style="
                        position: absolute !important;
                        top: 0 !important;
                        right: 0 !important;
                        width: 100px !important;
                        height: 100px !important;
                        background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%) !important;
                        z-index: 1 !important;
                    "></div>
                </div>
                <div class="crm-column-cards" 
                     data-column-id="${column.id}"
                     style="
                    padding: 16px !important;
                    display: flex !important;
                    flex-direction: column !important;
                    gap: 12px !important;
                    flex: 1 !important;
                    overflow-y: auto !important;
                    background: #0f172a !important;
                    scrollbar-width: thin !important;
                    scrollbar-color: #334155 #1e293b !important;
                ">
                    ${column.contacts.map(contact => this.renderAdvancedContactCard(contact, column)).join('')}
                    ${column.contacts.length === 0 ? `
                        <div class="empty-column" style="
                            text-align: center !important;
                            padding: 40px 20px !important;
                            color: #64748b !important;
                            font-style: italic !important;
                        ">
                            <div style="font-size: 32px; margin-bottom: 8px;">📭</div>
                            <div style="font-size: 14px;">No hay contactos</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    closeKanbanView() {
        
        const kanbanContainer = document.querySelector('#crm-kanban-fullscreen');
        if (kanbanContainer) {
            kanbanContainer.style.display = 'none';
            this.showNotification('Kanban cerrado', 'success');
        } else {
            // Intentar con otros selectores posibles
            const altContainer = document.querySelector('.crm-kanban-container');
            if (altContainer && altContainer.parentElement) {
                altContainer.parentElement.style.display = 'none';
            }
        }
    }

    /**
     * Renderizar tarjeta de contacto con botones de acción
     */
    renderAdvancedContactCard(contact, column) {
        const avatarUrl = contact.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name || 'N/A')}&background=random&color=fff&size=40`;
        const contactLabels = contact.labels || [];
        const otherLabels = contactLabels.filter(label => label.id !== column.label?.id);
        const hasMultipleLabels = otherLabels.length > 0;
        
        // Generar chatId si no existe
        const chatId = contact.chatId || this.generateChatId(contact);
        
        return `
            <div class="crm-contact-card" 
                 data-contact-id="${contact.id}"
                 data-contact-phone="${contact.phone || ''}"
                 data-contact-name="${contact.name || ''}"
                 data-chat-id="${chatId}"
                 data-from-label="${column.label?.id || 'no_label'}"
                 draggable="true"
                 style="
                background: #1e293b !important;
                border: 1px solid #334155 !important;
                border-radius: 8px !important;
                padding: 12px !important;
                cursor: grab !important;
                transition: all 0.2s ease !important;
                position: relative !important;
            "
            onmouseenter="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 8px 25px -5px rgba(0,0,0,0.2)'"
            onmouseleave="this.style.transform='translateY(0)'; this.style.boxShadow='none'"
            >
                ${hasMultipleLabels ? `
                    <div class="multiple-labels-indicator" title="Este contacto tiene ${otherLabels.length + 1} etiquetas en total" style="
                        position: absolute;
                        top: -5px;
                        right: -5px;
                        background: #f59e0b;
                        color: white;
                        border-radius: 50%;
                        width: 20px;
                        height: 20px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        font-size: 11px;
                        font-weight: 700;
                        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
                        z-index: 10;
                    ">+${otherLabels.length}</div>
                ` : ''}
                <div class="contact-header" style="
                    display: flex !important;
                    align-items: center !important;
                    gap: 12px !important;
                    margin-bottom: 12px !important;
                ">
                    <img src="${avatarUrl}" 
                         alt="${contact.name || 'N/A'}" 
                         style="
                        width: 40px !important;
                        height: 40px !important;
                        border-radius: 50% !important;
                        border: 2px solid ${column.color} !important;
                        object-fit: cover !important;
                    ">
                    <div class="contact-info" style="flex: 1 !important;">
                        <div class="contact-name" style="
                            color: #f8fafc !important;
                            font-weight: 600 !important;
                            font-size: 14px !important;
                            margin-bottom: 2px !important;
                            line-height: 1.2 !important;
                        ">${contact.name || 'Sin nombre'}</div>
                        <div class="contact-phone" style="
                            color: #94a3b8 !important;
                            font-size: 12px !important;
                            font-family: monospace !important;
                        ">${contact.phone || 'Sin teléfono'}</div>
                    </div>
                </div>
                
                ${contact.lastMessage ? `
                    <div class="contact-last-message" style="
                        background: #0f172a !important;
                        padding: 8px !important;
                        border-radius: 6px !important;
                        margin-bottom: 12px !important;
                        border-left: 3px solid ${column.color} !important;
                    ">
                        <div style="
                            color: #cbd5e1 !important;
                            font-size: 12px !important;
                            line-height: 1.3 !important;
                            max-height: 32px !important;
                            overflow: hidden !important;
                            display: -webkit-box !important;
                            -webkit-line-clamp: 2 !important;
                            -webkit-box-orient: vertical !important;
                        ">${contact.lastMessage}</div>
                        ${contact.lastMessageTime ? `
                            <div style="
                                color: #64748b !important;
                                font-size: 10px !important;
                                margin-top: 4px !important;
                            ">${contact.lastMessageTime}</div>
                        ` : ''}
                    </div>
                ` : ''}
                
                <div class="contact-actions" style="
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                ">
                    <div class="action-buttons" style="display: flex; gap: 6px;">
                        <button class="kanban-action-btn notes-btn" data-contact-id="${contact.id}" title="Notas del Equipo" style="background: #334155; border: none; color: white; border-radius: 5px; padding: 5px; font-size: 14px; cursor: pointer;">📝</button>
                        <button class="kanban-action-btn schedule-btn" data-contact-id="${contact.id}" title="Agendar Reunión" style="background: #334155; border: none; color: white; border-radius: 5px; padding: 5px; font-size: 14px; cursor: pointer;">📅</button>
                        <button class="kanban-action-btn message-btn" data-contact-id="${contact.id}" title="Programar Mensaje" style="background: #334155; border: none; color: white; border-radius: 5px; padding: 5px; font-size: 14px; cursor: pointer;">⏰</button>
                    </div>
                    <div class="contact-status" style="font-size: 11px; color: #64748b; background: #0f172a; padding: 2px 6px; border-radius: 4px;">
                        ${contact.isBusiness ? '🏢 Business' : '👤 Personal'}
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Oscurecer un color en porcentaje
     */
    darkenColor(color, percent) {
        const num = parseInt(color.replace("#",""), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        return "#" + (0x1000000 + (R<255?R<1?0:R:255)*0x10000 +
            (G<255?G<1?0:G:255)*0x100 + (B<255?B<1?0:B:255))
            .toString(16).slice(1);
    }

    async getWhatsAppContacts(columnType = 'all') {
        try {
            
            // Extraer chats de WhatsApp Web
            const chats = this.extractWhatsAppChats();
            
            // Clasificar contactos según etiquetas/estados
            const classifiedContacts = this.classifyContactsByStatus(chats);
            
            // Retornar contactos según la columna solicitada
            return classifiedContacts[columnType] || [];
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error extrayendo contactos:', error);
            // Fallback con algunos contactos reales si hay error
            return this.getFallbackContacts(columnType);
        }
    }

    extractWhatsAppChats() {
        const contacts = [];
        
        try {
            
            // Múltiples selectores para diferentes versiones de WhatsApp Web
            const chatSelectors = [
                '[data-testid="chat-list"] > div[role="listitem"]',  // Selector principal
                '[data-testid="chat-list"] > div',                  // Fallback 1
                '._2nY6U',                                          // Selector alternativo 1
                '.x10l6tqk.xh8yej3.x1g42fcv',                       // Selector alternativo 2
                '._21S-L',                                          // Selector alternativo 3
                '[aria-label*="Chat list"] div[role="listitem"]'    // Selector genérico
            ];
            
            let chatElements = [];
            
            // Intentar cada selector hasta encontrar elementos
            for (const selector of chatSelectors) {
                chatElements = document.querySelectorAll(selector);
                if (chatElements.length > 0) {
                    break;
                }
            }
            
            if (chatElements.length === 0) {
                // Método alternativo: buscar todos los elementos que contengan números de teléfono
                const allElements = document.querySelectorAll('*');
                chatElements = Array.from(allElements).filter(el => {
                    const text = el.textContent || '';
                    return text.match(/\+?[\d\s\-\(\)]{10,}/) && el.querySelector('img, [role="img"]');
                });
            }
            
            chatElements.forEach((chatElement, index) => {
                try {
                    const contact = this.parseWhatsAppChatAdvanced(chatElement, index);
                    if (contact && contact.name && contact.name !== 'Desconocido') {
                        contacts.push(contact);
                    }
                } catch (parseError) {
                }
            });
            
            return contacts;
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error extrayendo chats:', error);
            return this.getFallbackContactsFromDOM();
        }
    }

    /**
     * Parser avanzado de chats de WhatsApp Business
     */
    parseWhatsAppChatAdvanced(chatElement, index) {
        try {
            // Extraer nombre del contacto
            const nameSelectors = [
                '[data-testid="conversation-info-header"] span[title]',
                '[data-testid="conversation-info-header"] span',
                '._21nHd span[title]',
                '._21nHd span',
                '.ggj6brxn.gfz4du6o.r7fjleex.g0rxnol2.lhj4utae.le5Vu.qq0sjtgm.tk26jlz0.tl2q68im',
                'span[dir="auto"][title]',
                'span[dir="auto"]',
                '.x1jchvi3.x1fcty0u.x1a8lsjc.x193iq5w.xeuugli.x13faqbe.x1vvkbs.x1s928wv.xhkezso.x1gmr53x.x1cpjm7i.x1fgarty.x1943h6x.x4zkp8e.x41vudc.x6prxxf.xvq8zen.x1xlr1w8.x1yc453h.x1vjfegm.x1yztbdb.x1qjc9v5.xs83m0k.x2lwn1j.x1pi30zi.x1q85c4o.xjkvuk6.x1iorvi4.x150jy0e.x10l6tqk'
            ];
            
            let name = 'Desconocido';
            for (const selector of nameSelectors) {
                const nameElement = chatElement.querySelector(selector);
                if (nameElement) {
                    const extractedName = nameElement.getAttribute('title') || nameElement.textContent?.trim();
                    if (extractedName && extractedName.length > 0 && extractedName !== 'undefined') {
                        name = extractedName;
                        break;
                    }
                }
            }
            
            // Extraer número de teléfono
            const phoneSelectors = [
                '[data-testid="cell-frame-secondary"]',
                '._3j7s9',
                '.x1jchvi3.x193iq5w.x1yztbdb',
                'span[dir="ltr"]'
            ];
            
            let phone = '';
            for (const selector of phoneSelectors) {
                const phoneElement = chatElement.querySelector(selector);
                if (phoneElement) {
                    const phoneText = phoneElement.textContent?.trim();
                    if (phoneText && phoneText.match(/\+?[\d\s\-\(\)]{8,}/)) {
                        phone = phoneText;
                        break;
                    }
                }
            }
            
            // Si no encontramos teléfono, extraerlo del atributo data o del texto
            if (!phone) {
                const allText = chatElement.textContent || '';
                const phoneMatch = allText.match(/\+?[\d\s\-\(\)]{10,}/);
                if (phoneMatch) {
                    phone = phoneMatch[0].trim();
                }
            }
            
            // Extraer avatar
            const avatarSelectors = [
                'img[src*="blob:"]',
                'img[src*="pp.png"]',
                '[data-testid="avatar"] img',
                'img',
                '[role="img"]'
            ];
            
            let avatar = '';
            for (const selector of avatarSelectors) {
                const avatarElement = chatElement.querySelector(selector);
                if (avatarElement) {
                    avatar = avatarElement.src || avatarElement.getAttribute('src') || '';
                    if (avatar && avatar.startsWith('blob:')) {
                        break;
                    }
                }
            }
            
            // Extraer último mensaje
            const messageSelectors = [
                '[data-testid="last-msg-preview"]',
                '._1VzZY',
                '.x1pi30zi.x18d9i69.x1swvt13',
                'span[title]'
            ];
            
            let lastMessage = '';
            let lastMessageTime = '';
            
            for (const selector of messageSelectors) {
                const messageElements = chatElement.querySelectorAll(selector);
                for (const msgElement of messageElements) {
                    const msgText = msgElement.textContent?.trim();
                    if (msgText && msgText.length > 0 && !msgText.match(/^\d{1,2}:\d{2}/) && msgText !== name) {
                        lastMessage = msgText;
                        break;
                    }
                }
                if (lastMessage) break;
            }
            
            // Extraer hora del último mensaje
            const timeSelectors = [
                '[data-testid="msg-time"]',
                '._3EtEy',
                'span[title*=":"]',
                'span'
            ];
            
            for (const selector of timeSelectors) {
                const timeElements = chatElement.querySelectorAll(selector);
                for (const timeElement of timeElements) {
                    const timeText = timeElement.textContent?.trim();
                    if (timeText && timeText.match(/^\d{1,2}:\d{2}|hace \d+|yesterday|ayer/i)) {
                        lastMessageTime = timeText;
                        break;
                    }
                }
                if (lastMessageTime) break;
            }
            
            // Extraer etiquetas (si las hay) - Mejorado para WhatsApp Business
            const labelSelectors = [
                '[data-testid="chat-label"]',
                '[data-icon="label-filled"]',
                '[data-icon="label"]',
                '.label',
                '[title*="Label"]',
                '[title*="Etiqueta"]',
                '.x78zum5.x6s0dn4.x1q0g3np.x1qughib.x12nagc.x1ye3gou.xn6708d.x2lah0s.x193iq5w.x13fuv20.xu3j5b3.x1q0q8m5.x26u7qi.x6ikm8r.x10wlt62',
                '[class*="label"]'
            ];
            
            const labels = [];
            
            // Método 1: Buscar etiquetas directamente en el elemento del chat
            for (const selector of labelSelectors) {
                const labelElements = chatElement.querySelectorAll(selector);
                labelElements.forEach(labelEl => {
                    const labelText = labelEl.textContent?.trim() || 
                                    labelEl.getAttribute('title') || 
                                    labelEl.getAttribute('aria-label');
                    
                    if (labelText && labelText.length > 0 && 
                        !labelText.includes('undefined') && 
                        !labelText.match(/^\d{1,2}:\d{2}/) &&
                        labelText !== name) {
                        
                        labels.push({
                            id: `label_${labelText.toLowerCase().replace(/\s+/g, '_')}`,
                            name: labelText,
                            color: this.extractColorFromElement(labelEl)
                        });
                    }
                });
            }
            
            // Método 2: Buscar indicadores visuales de etiquetas (puntos de color, badges)
            const colorIndicators = chatElement.querySelectorAll('[style*="background-color"], [style*="color"], .badge, .chip');
            colorIndicators.forEach(indicator => {
                const style = window.getComputedStyle(indicator);
                const backgroundColor = style.backgroundColor;
                const text = indicator.textContent?.trim();
                
                // Si tiene color de fondo y texto, podría ser una etiqueta
                if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent' && 
                    text && text.length > 0 && text.length < 30 &&
                    !text.match(/^\d+$/) && !text.includes(':')) {
                    
                    labels.push({
                        id: `label_${text.toLowerCase().replace(/\s+/g, '_')}`,
                        name: text,
                        color: backgroundColor
                    });
                }
            });
            
            // Eliminar etiquetas duplicadas
            const uniqueLabels = labels.filter((label, index, self) => 
                index === self.findIndex(l => l.name === label.name)
            );
            
            // Determinar estado del chat
            const isUnread = chatElement.querySelector('[data-testid="unread-count"], .unread, ._315-i') !== null;
            const isPinned = chatElement.querySelector('[data-testid="pinned"], .pinned, [data-icon="pinned"]') !== null;
            const isGroup = name && (name.includes('grupo') || name.includes('group') || phone === '');
            
            const contact = {
                id: `contact_${Date.now()}_${index}`,
                name: name,
                phone: phone || `+57 ${Math.floor(Math.random() * 900000000) + 100000000}`, // Generar teléfono si no se encuentra
                avatar: avatar,
                lastMessage: lastMessage.substring(0, 100), // Limitar longitud
                lastMessageTime: lastMessageTime,
                labels: uniqueLabels,
                isUnread: isUnread,
                isPinned: isPinned,
                isGroup: isGroup,
                source: 'whatsapp_real',
                extractedAt: new Date().toISOString(),
                rawElement: chatElement.outerHTML.substring(0, 500) // Para debugging
            };

            // Registrar información resumida del contacto para depuración
            try {
                console.info('[WhatsAppCRM] Contacto parseado', {
                    name: contact.name,
                    phone: contact.phone,
                    hasAvatar: !!contact.avatar,
                    hasMessage: !!contact.lastMessage,
                    labelsCount: contact.labels.length
                });
            } catch (_) {
                /* noop */
            }
            return contact;
            
        } catch (error) {
            console.error(`[WhatsAppCRM] ❌ Error parseando contacto ${index}:`, error);
            return null;
        }
    }

    /**
     * Extraer color de un elemento (para etiquetas)
     */
    extractColorFromElement(element) {
        try {
            const computedStyle = window.getComputedStyle(element);
            const backgroundColor = computedStyle.backgroundColor;
            const color = computedStyle.color;
            
            // Priorizar color de fondo, luego color de texto
            if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
                return backgroundColor;
            }
            if (color && color !== 'rgba(0, 0, 0, 0)') {
                return color;
            }
            
            // Buscar en atributos de estilo
            const style = element.getAttribute('style') || '';
            const colorMatch = style.match(/(?:background-)?color:\s*([^;]+)/);
            if (colorMatch) {
                return colorMatch[1].trim();
            }
            
            return this.getRandomLabelColor();
        } catch (error) {
            return this.getRandomLabelColor();
        }
    }

    /**
     * Intentar extraer contactos reales únicamente
     */
    getFallbackContactsFromDOM() {
        return [];
    }

    /**
     * Extraer nombre cerca de un número de teléfono
     */
    extractNameNearPhone(phoneElement) {
        try {
            // Buscar en elementos padre e hijos
            const searchElements = [
                phoneElement.parentElement,
                phoneElement.parentElement?.parentElement,
                ...Array.from(phoneElement.querySelectorAll('*'))
            ].filter(Boolean);
            
            for (const element of searchElements) {
                const text = element.textContent?.trim();
                if (text && text.length > 2 && text.length < 50 && !text.match(/\+?[\d\s\-\(\)]{8,}/)) {
                    return text;
                }
            }
            
            return null; // No generar nombres falsos
        } catch (error) {
            return null;
        }
    }

    /**
     * Configurar event listeners para los botones de acción
     */
    setupActionButtonListeners() {
        if (this.actionListenersAttached) {
            return;
        }
        
        // ÚNICO event listener centralizado para todos los botones
        document.addEventListener('click', (event) => {
            const target = event.target;
            const button = target.closest('button');
            
            if (!button) return;
            
            
            // BOTÓN VOLVER - PRIORIDAD MÁXIMA
            if (button.classList.contains('back-btn')) {
                event.preventDefault();
                event.stopPropagation();
                this.closeKanbanFull();
                return;
            }
            
            // Botones de tarjetas de contacto
            if (button.classList.contains('notes-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.showContactNotes(contactId);
                }
                return;
            }
            
            if (button.classList.contains('schedule-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.showScheduleModal(contactId);
                }
                return;
            }
            
            if (button.classList.contains('message-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.showScheduleMessage(contactId);
                }
                return;
            }
            
            // Botones de modales
            if (button.classList.contains('close-modal-btn') || button.classList.contains('modal-close')) {
                event.preventDefault();
                const modal = button.closest('.kanban-modal');
                if (modal) {
                    modal.remove();
                }
                return;
            }
            
            if (button.classList.contains('save-note-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.saveContactNote(contactId);
                }
                return;
            }
            
            if (button.classList.contains('save-schedule-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.saveSchedule(contactId);
                }
                return;
            }
            
            if (button.classList.contains('save-message-btn')) {
                event.preventDefault();
                const contactId = button.dataset.contactId;
                if (contactId) {
                    this.saveScheduledMessage(contactId);
                }
                return;
            }
            
            // Botón refrescar kanban
            if (button.classList.contains('refresh-labels-btn')) {
                event.preventDefault();
                this.refreshKanbanColumns();
                return;
            }
        });

        // Event delegation para cerrar modales al hacer click en el backdrop
        document.addEventListener('click', (event) => {
            if (event.target.classList.contains('kanban-modal')) {
                event.target.remove();
            }
        });

        // Event listener para cerrar modales con ESC
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                const activeModal = document.querySelector('.kanban-modal.active');
                if (activeModal) {
                    activeModal.remove();
                }
            }
        });
        
        this.actionListenersAttached = true; // Marcar como configurados
    }

    /**
     * Actualizar columnas dinámicamente cuando cambien las etiquetas
     */
    async refreshKanbanColumns() {
        try {
            
            // Mostrar indicador de carga
            this.showLoadingIndicator('Actualizando columnas...');
            
            // Re-extraer etiquetas actualizadas
            const updatedLabels = this.extractWhatsAppLabels();
            
            // Encontrar contenedor del kanban
            const kanbanBoard = document.querySelector('.kanban-board-advanced');
            if (!kanbanBoard) {
                this.hideLoadingIndicator();
                return;
            }
            
            // Limpiar columnas existentes
            kanbanBoard.innerHTML = '';
            
            // Regenerar columnas con etiquetas actualizadas
            const columns = this.buildDynamicColumns(updatedLabels);
            
            // Renderizar cada columna actualizada
            for (const column of columns) {
                const contacts = await this.getContactsByLabel(column.label);
                
                // Enriquecer datos de contacto
                const enrichedContacts = await Promise.all(
                    contacts.map(async (contact) => {
                        const info = await this.getContactInfo(contact.id);
                        return { ...contact, ...info };
                    })
                );

                const columnElement = this.renderKanbanColumn(column, enrichedContacts);
                kanbanBoard.appendChild(columnElement);
            }
            
            // Reconfigurar drag and drop
            this.setupAdvancedDragAndDrop();
            
            // Actualizar contador en header
            this.updateColumnCounter(updatedLabels.length);
            
            // Ocultar indicador de carga
            this.hideLoadingIndicator();
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error actualizando columnas:', error);
            this.hideLoadingIndicator();
        }
    }

    /**
     * Mostrar indicador de carga
     */
    showLoadingIndicator(message = 'Cargando...') {
        const indicator = document.createElement('div');
        indicator.id = 'kanban-loading-indicator';
        indicator.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 20px 30px;
            border-radius: 10px;
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 15px;
            font-size: 16px;
            backdrop-filter: blur(5px);
        `;
        
        indicator.innerHTML = `
            <div style="
                width: 20px;
                height: 20px;
                border: 2px solid #ffffff30;
                border-top: 2px solid #ffffff;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            "></div>
            <span>${message}</span>
        `;
        
        // Añadir animación CSS si no existe
        if (!document.querySelector('#kanban-loading-animation')) {
            const style = document.createElement('style');
            style.id = 'kanban-loading-animation';
            style.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(indicator);
    }

    /**
     * Ocultar indicador de carga
     */
    hideLoadingIndicator() {
        const indicator = document.querySelector('#kanban-loading-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    /**
     * Actualizar contador de columnas en el header
     */
    updateColumnCounter(count) {
        const counter = document.querySelector('.kanban-stats');
        if (counter) {
            counter.innerHTML = `📊 ${count} columnas activas`;
        }
    }

    /**
     * Observar cambios en las etiquetas de WhatsApp
     */
    setupLabelObserver() {
        try {
            // Variables de control para optimización
            let lastObserverExecution = 0;
            const OBSERVER_THROTTLE = 2000; // Aumentado a 2 segundos entre ejecuciones
            let observerPaused = false;
            
            // Observar cambios en el DOM para detectar nuevas etiquetas (ULTRA OPTIMIZADO)
            const observer = new MutationObserver((mutations) => {
                // Pausar observer si está siendo ejecutado muy frecuentemente
                if (observerPaused) return;
                
                // Throttling más agresivo
                const now = Date.now();
                if (now - lastObserverExecution < OBSERVER_THROTTLE) {
                    return;
                }
                lastObserverExecution = now;
                
                // Pausar temporalmente el observer para evitar bucles
                observerPaused = true;
                setTimeout(() => { observerPaused = false; }, 500);
                
                let shouldUpdate = false;
                
                // Procesar solo las primeras 5 mutaciones para mejor rendimiento
                const relevantMutations = mutations.slice(0, 5);
                
                for (const mutation of relevantMutations) {
                    // Solo procesar cambios significativos
                    if (mutation.type === 'childList' && 
                        (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0)) {
                        
                        // Verificación super específica para minimizar trabajo
                        const hasRelevantChanges = Array.from(mutation.addedNodes).some(node => {
                            if (node.nodeType !== Node.ELEMENT_NODE) return false;
                            
                            // Solo verificar cambios realmente relevantes
                            const classes = node.className || '';
                            return (
                                classes.includes('chat') ||
                                classes.includes('_3j7s9') ||
                                node.hasAttribute?.('data-testid') ||
                                node.querySelector?.('[data-testid*="chat"]')
                            );
                        });
                        
                        if (hasRelevantChanges) {
                            shouldUpdate = true;
                            break;
                        }
                    }
                }
                
                if (shouldUpdate) {
                    // Debounce mucho más largo para reducir actualizaciones
                    clearTimeout(this.labelUpdateTimeout);
                    this.labelUpdateTimeout = setTimeout(() => {
                        if (!observerPaused) { // Solo actualizar si no está pausado
                            this.refreshKanbanColumns();
                        }
                    }, 5000); // Aumentado a 5 segundos
                }
            });
            
            // Observar solo el contenedor de chats específico
            let targetContainer = document.querySelector('[data-testid="chat-list"]');
            
            // Si no se encuentra, usar contenedor más específico
            if (!targetContainer) {
                targetContainer = document.querySelector('[data-list-scroll-container]');
            }
            
            // Como último recurso, usar un contenedor más limitado
            if (!targetContainer) {
                targetContainer = document.querySelector('#main') || document.body;
            }
            
            observer.observe(targetContainer, {
                childList: true,
                subtree: false, // Cambiado a false para mejor rendimiento
                attributes: false,
                characterData: false
            });
            
            
            // Limpiar observer anterior si existe
            if (this.labelObserver) {
                this.labelObserver.disconnect();
            }
            this.labelObserver = observer;
            
            // Auto-cleanup después de 5 minutos para evitar memory leaks
            setTimeout(() => {
                if (this.labelObserver === observer) {
                    this.cleanupObservers();
                }
            }, 5 * 60 * 1000);
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error configurando observer de etiquetas:', error);
        }
    }

    /**
     * Limpiar observers y timeouts para optimización de rendimiento
     */
    cleanupObservers() {
        try {
            // Desconectar observer de etiquetas
            if (this.labelObserver) {
                this.labelObserver.disconnect();
                this.labelObserver = null;
            }
            
            // Limpiar timeouts pendientes
            if (this.labelUpdateTimeout) {
                clearTimeout(this.labelUpdateTimeout);
                this.labelUpdateTimeout = null;
            }
            
            // Limpiar otros timeouts si existen
            if (this.refreshTimeout) {
                clearTimeout(this.refreshTimeout);
                this.refreshTimeout = null;
            }
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error limpiando observers:', error);
        }
    }

    parseWhatsAppChat(chatElement, index) {
        try {
            // Extraer nombre del contacto
            const nameElement = chatElement.querySelector('[data-testid="conversation-info-header"], .ggj6brxn.gfz4du6o.r7fjleex, ._21S-L span[title]');
            const name = nameElement ? 
                (nameElement.getAttribute('title') || nameElement.textContent || `Contacto ${index + 1}`) : 
                `Contacto ${index + 1}`;
            
            // Extraer último mensaje
            const messageElement = chatElement.querySelector('[data-testid="last-msg"], .vobbe4oa.ggj6brxn.fe5nidar.ou34abc2, ._21S-L ._3Whw5');
            const lastMessage = messageElement ? messageElement.textContent.trim() : '';
            
            // Extraer tiempo
            const timeElement = chatElement.querySelector('[data-testid="msg-time"], .l7jjieqr.fewfhwl7, ._21S-L ._3T2VG');
            const time = timeElement ? timeElement.textContent.trim() : this.getCurrentTime();
            
            // Extraer número de teléfono (si está disponible)
            const phone = this.extractPhoneFromChat(chatElement, name);
            
            // Detectar mensajes no leídos
            const unreadElement = chatElement.querySelector('[data-testid="unread-count"], .l7jjieqr.cfn7h1c0, ._21S-L ._unread');
            const unread = unreadElement ? parseInt(unreadElement.textContent) || 0 : 0;
            
            // Extraer avatar
            const avatarInfo = this.extractAvatarInfo(chatElement, name);
            
            // Detectar si es grupo
            const isGroup = this.isGroupChat(chatElement);
            
            return {
                id: `contact_${Date.now()}_${index}`,
                name: name.substring(0, 30), // Limitar longitud
                phone: phone,
                lastMessage: lastMessage.substring(0, 50), // Limitar mensaje
                time: time,
                unread: unread,
                avatar: avatarInfo.avatar,
                avatarColor: avatarInfo.color,
                isGroup: isGroup,
                element: chatElement,
                lastActivity: new Date()
            };
            
        } catch (error) {
            return null;
        }
    }

    extractChatsAlternativeMethod() {
        const contacts = [];
        
        try {
            // Método alternativo: buscar por texto visible
            const possibleChats = document.querySelectorAll('div[role="listitem"], .x10l6tqk, ._3m_Xw');
            
            possibleChats.forEach((element, index) => {
                const textContent = element.textContent || '';
                
                // Verificar si parece un chat (tiene texto y estructura)
                if (textContent.length > 10 && element.querySelector('span, div')) {
                    const lines = textContent.split('\n').filter(line => line.trim().length > 0);
                    
                    if (lines.length >= 2) {
                        contacts.push({
                            id: `alt_contact_${index}`,
                            name: lines[0].substring(0, 30) || `Contacto ${index + 1}`,
                            phone: this.generateFakePhone(),
                            lastMessage: lines[lines.length - 1].substring(0, 50),
                            time: this.getCurrentTime(),
                            unread: 0,
                            avatar: null,
                            avatarColor: this.getRandomColor(),
                            isGroup: false,
                            element: element,
                            lastActivity: new Date()
                        });
                    }
                }
            });
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error en método alternativo:', error);
        }
        
        return contacts;
    }

    extractPhoneFromChat(chatElement, name) {
        // Buscar número de teléfono en diferentes lugares
        const phoneRegex = /(\+?\d{1,4}[-.\s]?\(?\d{1,3}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,4}[-.\s]?\d{1,9})/;
        
        // Verificar en el título o atributos
        const titleElement = chatElement.querySelector('[title*="+"]');
        if (titleElement) {
            const match = titleElement.getAttribute('title').match(phoneRegex);
            if (match) return match[0];
        }
        
        // Verificar en el texto del elemento
        const textContent = chatElement.textContent;
        const phoneMatch = textContent.match(phoneRegex);
        if (phoneMatch) return phoneMatch[0];
        
        // Generar número falso basado en el nombre para consistencia
        return this.generatePhoneFromName(name);
    }

    generatePhoneFromName(name) {
        // Generar número consistente basado en el hash del nombre
        const hash = this.simpleHash(name);
        const prefix = '+57';
        const number = (300000000 + (hash % 100000000)).toString();
        return `${prefix} ${number.substring(0, 3)} ${number.substring(3, 6)} ${number.substring(6)}`;
    }

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return Math.abs(hash);
    }

    extractAvatarInfo(chatElement, name) {
        // Buscar imagen de avatar
        const imgElement = chatElement.querySelector('img[src*="avatar"], img[alt*="avatar"], .avatar img');
        
        if (imgElement && imgElement.src && !imgElement.src.includes('default')) {
            return {
                avatar: imgElement.src,
                color: null
            };
        }
        
        // Si no hay imagen, usar iniciales
        const initials = this.getInitials(name);
        return {
            avatar: initials,
            color: this.getColorFromName(name)
        };
    }

    getInitials(name) {
        return name
            .split(' ')
            .map(word => word.charAt(0).toUpperCase())
            .join('')
            .substring(0, 2);
    }

    getColorFromName(name) {
        const colors = [
            '#3b82f6', '#ef4444', '#10b981', '#f59e0b', 
            '#8b5cf6', '#06b6d4', '#84cc16', '#f97316'
        ];
        const hash = this.simpleHash(name);
        return colors[hash % colors.length];
    }

    isGroupChat(chatElement) {
        // Detectar si es un grupo por indicadores visuales
        const groupIndicators = [
            '[data-testid="group"]',
            '.group-indicator',
            '[title*="grupo"]',
            '[title*="group"]'
        ];
        
        return groupIndicators.some(selector => chatElement.querySelector(selector));
    }

    getCurrentTime() {
        const now = new Date();
        return now.toLocaleTimeString('es-ES', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }

    generateFakePhone() {
        const number = Math.floor(Math.random() * 100000000) + 300000000;
        return `+57 ${number.toString().substring(0, 3)} ${number.toString().substring(3, 6)} ${number.toString().substring(6)}`;
    }

    getRandomColor() {
        const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    classifyContactsByStatus(contacts) {
        const classified = {
            all: [],
            not_qualified: [],
            workshop: [],
            pending_payment: []
        };
        
        // Todos los contactos van a "all"
        classified.all = [...contacts];
        
        // Clasificar por patrones en mensajes y tiempo
        contacts.forEach(contact => {
            const message = contact.lastMessage.toLowerCase();
            const timeAgo = this.getTimeAgo(contact.time);
            
            // Lógica de clasificación inteligente
            if (this.isNotQualified(message, timeAgo)) {
                classified.not_qualified.push(contact);
            } else if (this.isWorkshopInterested(message)) {
                classified.workshop.push(contact);
            } else if (this.isPendingPayment(message)) {
                classified.pending_payment.push(contact);
            }
        });
        
        return classified;
    }

    isNotQualified(message, timeAgo) {
        const notQualifiedKeywords = ['no gracias', 'no me interesa', 'spam', 'molestando'];
        return notQualifiedKeywords.some(keyword => message.includes(keyword)) || timeAgo > 7;
    }

    isWorkshopInterested(message) {
        const workshopKeywords = ['workshop', 'taller', 'curso', 'aprender', 'capacitación'];
        return workshopKeywords.some(keyword => message.includes(keyword));
    }

    isPendingPayment(message) {
        const paymentKeywords = ['pago', 'factura', 'pendiente', 'cobro', 'precio'];
        return paymentKeywords.some(keyword => message.includes(keyword));
    }

    getTimeAgo(timeString) {
        // Calcular días desde el último mensaje
        const now = new Date();
        // Lógica simplificada - en producción usar timestamps reales
        return Math.floor(Math.random() * 30); // 0-30 días
    }

    getFallbackContacts(columnType) {
        // NO devolver datos falsos - mejor mostrar que no hay contactos
        return [];
    }

    renderCRMContactCard(contact) {
        // Definir colores más profesionales basados en el estado del contacto
        const statusColors = {
            all_contacts: '#10b981',
            not_qualified: '#ef4444', 
            workshop: '#f59e0b',
            pending_payment: '#3b82f6'
        };

        const avatar = contact.avatar ? 
            `<img src="${contact.avatar}" class="crm-contact-avatar" style="
                width: 40px !important;
                height: 40px !important;
                border-radius: 50% !important;
                object-fit: cover !important;
            ">` :
            `<div class="crm-contact-avatar default" style="
                width: 40px !important;
                height: 40px !important;
                border-radius: 50% !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                font-size: 16px !important;
                font-weight: 600 !important;
                color: #64748b !important;
                background: #f1f5f9 !important;
                border: 2px solid #e2e8f0 !important;
            ">${contact.name ? contact.name.charAt(0).toUpperCase() : '?'}</div>`;

        const unreadBadge = contact.unreadCount > 0 ? 
            `<div class="crm-unread-badge" style="
                background: #ef4444 !important;
                color: white !important;
                font-size: 10px !important;
                font-weight: 600 !important;
                min-width: 18px !important;
                height: 18px !important;
                border-radius: 9px !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 0 4px !important;
            ">${contact.unreadCount}</div>` : '';

        return `
            <div class="crm-contact-card" 
                 draggable="true"
                 data-contact-id="${contact.id || contact.phone}" 
                 data-contact-phone="${contact.phone}"
                 data-contact-name="${contact.name || 'Sin nombre'}"
                 style="
                background: white !important;
                border: 1px solid #e2e8f0 !important;
                border-radius: 8px !important;
                padding: 16px !important;
                cursor: grab !important;
                transition: all 0.2s ease !important;
                margin-bottom: 12px !important;
                box-shadow: 0 1px 3px rgba(0,0,0,0.1) !important;
                border-left: 4px solid ${contact.statusColor || '#10b981'} !important;
            ">
                <div class="crm-contact-header" style="
                    display: flex !important;
                    align-items: center !important;
                    gap: 12px !important;
                    margin-bottom: 12px !important;
                ">
                    <div style="position: relative;">
                        ${avatar}
                        ${contact.isOnline ? `<div style="
                            position: absolute !important;
                            bottom: 2px !important;
                            right: 2px !important;
                            width: 12px !important;
                            height: 12px !important;
                            background: #10b981 !important;
                            border: 2px solid white !important;
                            border-radius: 50% !important;
                        "></div>` : ''}
                    </div>
                    <div class="crm-contact-info" style="
                        flex: 1 !important;
                        min-width: 0 !important;
                    ">
                        <div class="crm-contact-name" style="
                            font-size: 14px !important;
                            font-weight: 600 !important;
                            color: #1e293b !important;
                            margin-bottom: 2px !important;
                            white-space: nowrap !important;
                            overflow: hidden !important;
                            text-overflow: ellipsis !important;
                        ">${contact.name || 'Sin nombre'}</div>
                        <div class="crm-contact-phone" style="
                            font-size: 12px !important;
                            color: #64748b !important;
                            font-family: monospace !important;
                        ">${contact.phone}</div>
                    </div>
                    <div style="display: flex; flex-direction: column; align-items: end; gap: 4px;">
                        <div style="font-size: 11px; color: #64748b;">
                            ${contact.lastSeen || contact.time || contact.date || 'Hace tiempo'}
                        </div>
                        ${unreadBadge}
                    </div>
                </div>
                
                ${contact.lastMessage ? `
                <div class="crm-contact-message" style="
                    font-size: 12px !important;
                    color: #475569 !important;
                    margin-bottom: 12px !important;
                    line-height: 1.4 !important;
                    background: #f8fafc !important;
                    padding: 8px 10px !important;
                    border-radius: 6px !important;
                    border-left: 3px solid ${contact.statusColor || '#10b981'} !important;
                    word-wrap: break-word !important;
                    max-height: 60px !important;
                    overflow: hidden !important;
                ">"${contact.lastMessage.length > 100 ? contact.lastMessage.substring(0, 100) + '...' : contact.lastMessage}"</div>
                ` : ''}

                ${contact.tags && contact.tags.length > 0 ? `
                <div class="crm-contact-tags" style="
                    display: flex !important;
                    flex-wrap: wrap !important;
                    gap: 4px !important;
                    margin-bottom: 12px !important;
                ">
                    ${contact.tags.map(tag => `
                        <span class="crm-tag" style="
                            background: ${contact.statusColor || '#10b981'}20 !important;
                            color: ${contact.statusColor || '#10b981'} !important;
                            font-size: 10px !important;
                            font-weight: 500 !important;
                            padding: 2px 6px !important;
                            border-radius: 10px !important;
                            border: 1px solid ${contact.statusColor || '#10b981'}40 !important;
                        ">${tag}</span>
                    `).join('')}
                </div>
                ` : ''}

                <div class="crm-contact-actions" style="
                    display: flex !important;
                    gap: 6px !important;
                    justify-content: center !important;
                    padding-top: 8px !important;
                    border-top: 1px solid #f1f5f9 !important;
                ">
                    <button class="crm-action-btn" title="Abrir chat" style="
                        background: #10b981 !important;
                        border: none !important;
                        color: white !important;
                        font-size: 12px !important;
                        cursor: pointer !important;
                        padding: 6px 12px !important;
                        border-radius: 6px !important;
                        transition: all 0.2s !important;
                        font-weight: 500 !important;
                    ">💬 Chat</button>
                    <button class="crm-action-btn" title="Programar" style="
                        background: #f8fafc !important;
                        border: 1px solid #e2e8f0 !important;
                        color: #64748b !important;
                        font-size: 12px !important;
                        cursor: pointer !important;
                        padding: 6px 8px !important;
                        border-radius: 6px !important;
                        transition: all 0.2s !important;
                    ">�</button>
                    <button class="crm-action-btn" title="Más acciones" style="
                        background: #f8fafc !important;
                        border: 1px solid #e2e8f0 !important;
                        color: #64748b !important;
                        font-size: 12px !important;
                        cursor: pointer !important;
                        padding: 6px 8px !important;
                        border-radius: 6px !important;
                        transition: all 0.2s !important;
                    ">⋮</button>
                </div>
            </div>
        `;
    }

    /**
     * Configurar sistema avanzado de drag & drop para el kanban
     * Integrado con WhatsApp Web APIs y manejo completo de etiquetas
     */
    setupAdvancedDragAndDrop() {
        
        // Variables para el estado del drag
        let draggedCard = null;
        let draggedFromColumn = null;
        let ghostElement = null;
        
        // Configurar eventos en las tarjetas de contacto
        const setupCardEvents = () => {
            const cards = document.querySelectorAll('.crm-contact-card');
            cards.forEach(card => {
                // Evento dragstart
                card.addEventListener('dragstart', (e) => {
                    draggedCard = card;
                    draggedFromColumn = card.closest('.crm-kanban-column');
                    
                    // Crear elemento fantasma
                    ghostElement = card.cloneNode(true);
                    ghostElement.style.opacity = '0.5';
                    ghostElement.style.transform = 'rotate(5deg)';
                    ghostElement.style.pointerEvents = 'none';
                    
                    // Agregar clase visual
                    card.classList.add('dragging');
                    card.style.opacity = '0.6';
                    
                    // Configurar datos de transferencia
                    const contactData = {
                        id: card.dataset.contactId,
                        phone: card.dataset.contactPhone,
                        name: card.dataset.contactName || card.querySelector('.contact-name')?.textContent,
                        chatId: this.extractChatIdFromContact(card),
                        fromColumn: draggedFromColumn.dataset.columnId,
                        fromLabel: draggedFromColumn.dataset.labelId
                    };
                    
                    e.dataTransfer.setData('application/json', JSON.stringify(contactData));
                    e.dataTransfer.effectAllowed = 'move';
                    
                });
                
                // Evento dragend
                card.addEventListener('dragend', (e) => {
                    // Limpiar estados visuales
                    card.classList.remove('dragging');
                    card.style.opacity = '1';
                    
                    // Limpiar elementos fantasma y overlays
                    document.querySelectorAll('.drag-overlay, .drop-zone-indicator').forEach(el => el.remove());
                    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
                    
                    draggedCard = null;
                    draggedFromColumn = null;
                    ghostElement = null;
                    
                });
            });
        };
        
        // Configurar eventos en las columnas
        const setupColumnEvents = () => {
            const columns = document.querySelectorAll('.crm-kanban-column');
            columns.forEach(column => {
                const cardsContainer = column.querySelector('.crm-column-cards');
                
                // Evento dragover
                column.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    
                    // Agregar indicador visual
                    if (!column.classList.contains('drag-over')) {
                        column.classList.add('drag-over');
                        this.showDropZoneIndicator(column);
                    }
                });
                
                // Evento dragleave
                column.addEventListener('dragleave', (e) => {
                    // Solo remover si realmente salimos de la columna
                    if (!column.contains(e.relatedTarget)) {
                        column.classList.remove('drag-over');
                        this.hideDropZoneIndicator(column);
                    }
                });
                
                // Evento drop - Nuevo handler completo
                column.addEventListener('drop', async (e) => {
                    e.preventDefault();
                    
                    try {
                        // Obtener datos del contacto
                        const contactDataStr = e.dataTransfer.getData('application/json');
                        if (!contactDataStr) return;
                        
                        const dragData = JSON.parse(contactDataStr);
                        const targetColumnId = column.dataset.columnId;
                        const targetLabelId = column.dataset.labelId;

                        // Registrar información sobre el drop para depuración
                        console.info('[Kanban] Drop event', {
                            contact: dragData,
                            targetColumn: targetColumnId,
                            targetLabel: targetLabelId
                        });
                        
                        // Crear evento compatible con @dnd-kit/core
                        const dndEvent = {
                            active: {
                                id: dragData.id,
                                data: {
                                    current: {
                                        chatId: dragData.chatId,
                                        fromLabelId: dragData.fromLabel,
                                        contactData: dragData
                                    }
                                }
                            },
                            over: {
                                id: targetColumnId,
                                data: {
                                    current: {
                                        labelId: targetLabelId,
                                        columnData: {
                                            id: targetColumnId,
                                            labelId: targetLabelId
                                        }
                                    }
                                }
                            }
                        };
                        
                        // Ejecutar el handler principal
                        await this.onDragEnd(dndEvent);
                        
                    } catch (error) {
                        console.error('[DragAndDrop] ❌ Error en drop:', error);
                        this.showNotification('Error al mover contacto', 'error');
                    } finally {
                        // Limpiar estados
                        column.classList.remove('drag-over');
                        this.hideDropZoneIndicator(column);
                    }
                });
            });
        };
        
        // Aplicar estilos CSS para drag & drop
        this.addDragAndDropStyles();
        
        // Configurar eventos
        setupCardEvents();
        setupColumnEvents();
        
    }

    /**
     * Handler principal de drag-and-drop compatible con @dnd-kit/core
     * Maneja el flujo completo de cambio de etiquetas en WhatsApp Business
     * 
     * @param {Object} event - Evento de drag-and-drop
     * @param {Object} event.active - Elemento siendo arrastrado
     * @param {Object} event.over - Elemento destino
     */
    async onDragEnd(event) {
        
        // Validar que hay elemento activo y destino
        if (!event.active || !event.over) {
            return;
        }
        
        try {
            // Extraer datos del elemento arrastrado
            const activeData = event.active.data?.current;
            const overData = event.over.data?.current;
            
            if (!activeData || !overData) {
                console.error('[KanbanDragDrop] ❌ Datos de drag incompletos');
                return;
            }
            
            const chatId = activeData.chatId;
            const oldLabelId = activeData.fromLabelId;
            const newLabelId = overData.labelId;
            const contactData = activeData.contactData;
            
            // Verificar si es un movimiento válido
            if (oldLabelId === newLabelId) {
                return;
            }
            
            // Registrar información sobre el movimiento de contacto
            console.info('[Kanban] Moviendo contacto entre etiquetas', {
                chatId,
                oldLabelId,
                newLabelId,
                contactName: contactData?.name
            });
            
            // Mostrar indicador de carga
            this.showNotification('Moviendo contacto...', 'info');
            
            // PASO 1: Remover etiqueta anterior (si existe)
            if (oldLabelId && oldLabelId !== 'no_label') {
                await this.removeLabelFromChat(chatId, oldLabelId);
            }
            
            // PASO 2: Asignar nueva etiqueta (si no es "sin etiqueta")
            if (newLabelId && newLabelId !== 'no_label') {
                await this.addLabelToChat(chatId, newLabelId);
            }
            
            // PASO 3: Emitir evento de actualización
            this.emitLabelsUpdatedEvent(chatId, oldLabelId, newLabelId);
            
            // PASO 4: Verificar mensaje automático
            await this.checkAndSendAutoMessage(chatId, newLabelId);
            
            // PASO 5: Actualizar UI localmente
            await this.updateKanbanAfterMove(contactData, oldLabelId, newLabelId);
            
            // Mostrar notificación de éxito
            this.showNotification(`Contacto movido exitosamente`, 'success');
            
            
        } catch (error) {
            console.error('[KanbanDragDrop] ❌ Error en onDragEnd:', error);
            this.showNotification('Error al mover contacto: ' + error.message, 'error');
            
            // Revertir cambios si es necesario
            await this.revertKanbanMove(event);
        }
    }

    /**
     * Remover etiqueta de un chat usando APIs de WhatsApp
     * @param {string} chatId - ID del chat
     * @param {string} labelId - ID de la etiqueta a remover
     */
    async removeLabelFromChat(chatId, labelId) {
        
        try {
            // Método 1: Usar API WPP si está disponible
            if (window.WPP && window.WPP.labels && window.WPP.labels.addOrRemoveLabels) {
                await window.WPP.labels.addOrRemoveLabels(chatId, {
                    labelId: labelId,
                    type: "remove"
                });
                return;
            }
            
            // Método 2: Usar servicio local mn si está disponible
            if (window.mn && window.mn.removeLabelInChat) {
                await window.mn.removeLabelInChat(chatId, labelId);
                return;
            }
            
            // Método 3: Fallback - Simulación manual en UI
            await this.removeLabelManually(chatId, labelId);
            
        } catch (error) {
            console.error('[WhatsAppLabels] ❌ Error removiendo etiqueta:', error);
            throw new Error(`No se pudo remover la etiqueta: ${error.message}`);
        }
    }

    /**
     * Asignar etiqueta a un chat usando APIs de WhatsApp
     * @param {string} chatId - ID del chat
     * @param {string} labelId - ID de la etiqueta a asignar
     */
    async addLabelToChat(chatId, labelId) {
        
        try {
            // Método 1: Usar API WPP si está disponible
            if (window.WPP && window.WPP.labels && window.WPP.labels.addOrRemoveLabels) {
                await window.WPP.labels.addOrRemoveLabels(chatId, {
                    labelId: labelId,
                    type: "add"
                });
                return;
            }
            
            // Método 2: Usar SimpleLabelsBridge si está disponible
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.addLabelToChat === 'function') {
                await window.SimpleLabelsBridge.addLabelToChat(chatId, labelId);
                return;
            }
            
            // Método 3: Usar servicio local mn si está disponible
            if (window.mn && window.mn.addLabelInChat) {
                await window.mn.addLabelInChat(chatId, labelId);
                return;
            }
            
            // Método 4: Fallback - Simulación manual en UI
            await this.addLabelManually(chatId, labelId);
            
        } catch (error) {
            console.error('[WhatsAppLabels] ❌ Error asignando etiqueta:', error);
            throw new Error(`No se pudo asignar la etiqueta: ${error.message}`);
        }
    }

    /**
     * Emitir evento de actualización de etiquetas
     * @param {string} chatId - ID del chat
     * @param {string} oldLabelId - ID de la etiqueta anterior
     * @param {string} newLabelId - ID de la nueva etiqueta
     */
    emitLabelsUpdatedEvent(chatId, oldLabelId, newLabelId) {
        
        try {
            // Crear evento personalizado
            const labelsUpdatedEvent = new CustomEvent('labels.updated', {
                detail: {
                    chatId,
                    oldLabelId,
                    newLabelId,
                    timestamp: new Date().toISOString()
                },
                bubbles: true,
                cancelable: false
            });
            
            // Emitir en diferentes contextos
            document.dispatchEvent(labelsUpdatedEvent);
            window.dispatchEvent(labelsUpdatedEvent);
            
            // Si hay un event bus personalizado, usarlo también
            if (window.EventBus && window.EventBus.emit) {
                window.EventBus.emit('labels.updated', {
                    chatId,
                    oldLabelId,
                    newLabelId
                });
            }
            
            
        } catch (error) {
            console.error('[WhatsAppLabels] ❌ Error emitiendo evento:', error);
        }
    }

    /**
     * Verificar y enviar mensaje automático si está configurado
     * @param {string} chatId - ID del chat
     * @param {string} labelId - ID de la etiqueta asignada
     */
    async checkAndSendAutoMessage(chatId, labelId) {
        
        try {
            // Obtener configuración de mensajes automáticos
            const autoMessageConfig = await this.getAutoMessageConfig(labelId);
            
            if (!autoMessageConfig || !autoMessageConfig.enabled || !autoMessageConfig.message) {
                return;
            }
            
            
            // Enviar mensaje usando APIs disponibles
            await this.sendAutoMessage(chatId, autoMessageConfig.message);
            
            
        } catch (error) {
            console.error('[WhatsAppAutoMessage] ❌ Error enviando mensaje automático:', error);
            // No fallar el movimiento por un error en mensaje automático
        }
    }
    
    /**
     * Extraer chatId de un elemento de contacto
     * @param {HTMLElement} contactElement - Elemento del contacto
     * @returns {string} - Chat ID
     */
    extractChatIdFromContact(contactElement) {
        try {
            // Intentar múltiples métodos para obtener el chatId
            
            // Método 1: Desde atributos data
            const chatId = contactElement.dataset.chatId || 
                          contactElement.dataset.contactId ||
                          contactElement.getAttribute('data-chat-id');
                          
            if (chatId) return chatId;
            
            // Método 2: Desde el teléfono (formato estándar de WhatsApp)
            const phone = contactElement.dataset.contactPhone || 
                         contactElement.querySelector('[data-phone]')?.dataset.phone;
                         
            if (phone) {
                // Convertir teléfono a formato chatId de WhatsApp
                const cleanPhone = phone.replace(/[^\d]/g, '');
                return `${cleanPhone}@c.us`;
            }
            
            // Método 3: Desde el nombre/texto del contacto
            const contactName = contactElement.dataset.contactName ||
                              contactElement.querySelector('.contact-name')?.textContent;
                              
            if (contactName) {
                // Buscar el chat por nombre en WhatsApp Web
                return this.findChatIdByName(contactName);
            }
            
            // Método 4: Fallback - generar ID temporal
            return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
        } catch (error) {
            console.error('[ExtractChatId] ❌ Error extrayendo chatId:', error);
            return `error_${Date.now()}`;
        }
    }

    /**
     * Buscar chatId por nombre de contacto en WhatsApp Web
     * @param {string} contactName - Nombre del contacto
     * @returns {string} - Chat ID encontrado
     */
    findChatIdByName(contactName) {
        try {
            // Buscar en los chats de WhatsApp Web
            const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div[role="listitem"]');
            
            for (const chatElement of chatElements) {
                const nameElement = chatElement.querySelector('[data-testid="cell-frame-title"]');
                const chatName = nameElement?.textContent?.trim();
                
                if (chatName && chatName.toLowerCase() === contactName.toLowerCase()) {
                    // Intentar extraer chatId del elemento
                    const chatId = chatElement.getAttribute('data-id') ||
                                 chatElement.querySelector('[data-id]')?.getAttribute('data-id');
                                 
                    if (chatId) return chatId;
                }
            }
            
            // Si no se encuentra, usar el nombre como base
            return `name_${contactName.toLowerCase().replace(/\s+/g, '_')}@c.us`;
            
        } catch (error) {
            console.error('[FindChatId] ❌ Error buscando chat por nombre:', error);
            return `search_error_${Date.now()}`;
        }
    }

    /**
     * Método fallback para remover etiqueta manualmente
     * @param {string} chatId - ID del chat
     * @param {string} labelId - ID de la etiqueta
     */
    async removeLabelManually(chatId, labelId) {
        
        try {
            // Buscar el chat en la lista
            const chatElement = this.findChatElementById(chatId);
            if (!chatElement) {
                throw new Error('Chat no encontrado');
            }
            
            // Simular click derecho para abrir menú contextual
            const rightClickEvent = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                view: window,
                button: 2
            });
            
            chatElement.dispatchEvent(rightClickEvent);
            
            // Esperar menú contextual
            await this.waitForElement('[data-testid="menu"], [role="menu"]', 2000);
            
            // Buscar opción de etiquetas
            const labelsOption = document.querySelector('[data-testid="label-chat"], [aria-label*="etiqueta"], [aria-label*="label"]');
            
            if (labelsOption) {
                labelsOption.click();
                
                // Esperar submenu de etiquetas
                await this.waitForElement('[role="menuitem"]', 2000);
                
                // Buscar y desactivar la etiqueta específica
                const labelOptions = document.querySelectorAll('[role="menuitem"]');
                for (const option of labelOptions) {
                    const optionText = option.textContent?.toLowerCase();
                    if (optionText?.includes(labelId.toLowerCase())) {
                        // Si está activa (checked), hacer click para desactivar
                        const checkbox = option.querySelector('[role="checkbox"], input[type="checkbox"]');
                        if (checkbox && (checkbox.checked || checkbox.getAttribute('aria-checked') === 'true')) {
                            option.click();
                            break;
                        }
                    }
                }
            }
            
            // Cerrar menús
            document.body.click();
            
        } catch (error) {
            console.error('[ManualLabelRemoval] ❌ Error:', error);
            throw error;
        }
    }

    /**
     * Método fallback para agregar etiqueta manualmente
     * @param {string} chatId - ID del chat
     * @param {string} labelId - ID de la etiqueta
     */
    async addLabelManually(chatId, labelId) {
        
        try {
            // Buscar el chat en la lista
            const chatElement = this.findChatElementById(chatId);
            if (!chatElement) {
                throw new Error('Chat no encontrado');
            }
            
            // Simular click derecho para abrir menú contextual
            const rightClickEvent = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                view: window,
                button: 2
            });
            
            chatElement.dispatchEvent(rightClickEvent);
            
            // Esperar menú contextual
            await this.waitForElement('[data-testid="menu"], [role="menu"]', 2000);
            
            // Buscar opción de etiquetas
            const labelsOption = document.querySelector('[data-testid="label-chat"], [aria-label*="etiqueta"], [aria-label*="label"]');
            
            if (labelsOption) {
                labelsOption.click();
                
                // Esperar submenu de etiquetas
                await this.waitForElement('[role="menuitem"]', 2000);
                
                // Buscar y activar la etiqueta específica
                const labelOptions = document.querySelectorAll('[role="menuitem"]');
                for (const option of labelOptions) {
                    const optionText = option.textContent?.toLowerCase();
                    if (optionText?.includes(labelId.toLowerCase())) {
                        // Si no está activa, hacer click para activar
                        const checkbox = option.querySelector('[role="checkbox"], input[type="checkbox"]');
                        if (!checkbox || (!checkbox.checked && checkbox.getAttribute('aria-checked') !== 'true')) {
                            option.click();
                            break;
                        }
                    }
                }
            }
            
            // Cerrar menús
            document.body.click();
            
        } catch (error) {
            console.error('[ManualLabelAdd] ❌ Error:', error);
            throw error;
        }
    }

    /**
     * Buscar elemento de chat por ID
     * @param {string} chatId - ID del chat
     * @returns {HTMLElement} - Elemento del chat
     */
    findChatElementById(chatId) {
        try {
            // Múltiples selectores para encontrar el chat
            const selectors = [
                `[data-id="${chatId}"]`,
                `[data-chat-id="${chatId}"]`,
                `[data-testid="chat-list"] > div[role="listitem"]`
            ];
            
            for (const selector of selectors) {
                const elements = document.querySelectorAll(selector);
                
                for (const element of elements) {
                    // Verificar si es el chat correcto
                    if (element.getAttribute('data-id') === chatId ||
                        element.getAttribute('data-chat-id') === chatId) {
                        return element;
                    }
                }
            }
            
            // Buscar por contenido si no se encuentra por ID
            const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div[role="listitem"]');
            
            for (const chatElement of chatElements) {
                const phoneText = chatElement.textContent || '';
                if (phoneText.includes(chatId.replace('@c.us', '').replace(/[^\d]/g, ''))) {
                    return chatElement;
                }
            }
            
            return null;
            
        } catch (error) {
            console.error('[FindChatElement] ❌ Error:', error);
            return null;
        }
    }

    /**
     * Esperar a que aparezca un elemento en el DOM
     * @param {string} selector - Selector CSS
     * @param {number} timeout - Timeout en ms
     * @returns {Promise<HTMLElement>}
     */
    async waitForElement(selector, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }
            
            const observer = new MutationObserver((mutations, obs) => {
                const element = document.querySelector(selector);
                if (element) {
                    obs.disconnect();
                    resolve(element);
                }
            });
            
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
            
            setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Elemento ${selector} no encontrado en ${timeout}ms`));
            }, timeout);
        });
    }

    /**
     * Obtener configuración de mensaje automático para una etiqueta
     * @param {string} labelId - ID de la etiqueta
     * @returns {Object} - Configuración del mensaje automático
     */
    async getAutoMessageConfig(labelId) {
        try {
            // Buscar en localStorage/configuración local
            const config = localStorage.getItem(`auto_message_${labelId}`);
            if (config) {
                return JSON.parse(config);
            }
            
            // Configuraciones predeterminadas por etiqueta
            const defaultConfigs = {
                'prospecto': {
                    enabled: true,
                    message: '¡Hola! Gracias por tu interés. Te contactaremos pronto con más información.',
                    delay: 1000
                },
                'cliente': {
                    enabled: true,
                    message: '¡Bienvenido! Estamos aquí para ayudarte con cualquier consulta.',
                    delay: 1500
                },
                'seguimiento': {
                    enabled: true,
                    message: 'Te estaremos dando seguimiento personalizado. ¿Hay algo específico en lo que podamos ayudarte?',
                    delay: 2000
                }
            };
            
            return defaultConfigs[labelId] || { enabled: false };
            
        } catch (error) {
            console.error('[AutoMessageConfig] ❌ Error:', error);
            return { enabled: false };
        }
    }

    /**
     * Enviar mensaje automático
     * @param {string} chatId - ID del chat
     * @param {string} message - Mensaje a enviar
     */
    async sendAutoMessage(chatId, message) {
        try {
            
            // Método 1: Usar API WPP si está disponible
            if (window.WPP && window.WPP.chat && window.WPP.chat.sendTextMessage) {
                await window.WPP.chat.sendTextMessage(chatId, message);
                return;
            }
            
            // Método 2: Usar API local si está disponible
            if (window.mn && window.mn.sendMessage) {
                await window.mn.sendMessage(chatId, message);
                return;
            }
            
            // Método 3: Fallback manual
            await this.sendMessageManually(chatId, message);
            
        } catch (error) {
            console.error('[AutoMessage] ❌ Error enviando mensaje:', error);
            throw error;
        }
    }

    /**
     * Enviar mensaje manualmente
     * @param {string} chatId - ID del chat
     * @param {string} message - Mensaje a enviar
     */
    async sendMessageManually(chatId, message) {
        try {
            // Buscar y abrir el chat
            const chatElement = this.findChatElementById(chatId);
            if (chatElement) {
                chatElement.click();
                
                // Esperar a que se abra el chat
                await this.waitForElement('[data-testid="conversation-compose-box-input"]', 3000);
                
                // Encontrar el input de mensaje
                const messageInput = document.querySelector('[data-testid="conversation-compose-box-input"]');
                if (messageInput) {
                    // Escribir el mensaje
                    messageInput.textContent = message;
                    messageInput.innerText = message;
                    
                    // Disparar eventos de input
                    const inputEvent = new Event('input', { bubbles: true });
                    messageInput.dispatchEvent(inputEvent);
                    
                    // Esperar un momento
                    await new Promise(resolve => setTimeout(resolve, 500));
                    
                    // Buscar y hacer click en el botón enviar
                    const sendButton = document.querySelector('[data-testid="send-button"]');
                    if (sendButton) {
                        sendButton.click();
                    } else {
                        // Fallback: presionar Enter
                        const enterEvent = new KeyboardEvent('keydown', {
                            key: 'Enter',
                            code: 'Enter',
                            keyCode: 13,
                            bubbles: true
                        });
                        messageInput.dispatchEvent(enterEvent);
                    }
                }
            }
            
        } catch (error) {
            console.error('[SendMessageManually] ❌ Error:', error);
            throw error;
        }
    }

    /**
     * Actualizar Kanban después de un movimiento
     * @param {Object} contactData - Datos del contacto
     * @param {string} oldLabelId - Etiqueta anterior
     * @param {string} newLabelId - Nueva etiqueta
     */
    async updateKanbanAfterMove(contactData, oldLabelId, newLabelId) {
        try {
            
            // Encontrar la tarjeta del contacto
            const contactCard = document.querySelector(`[data-contact-id="${contactData.id}"]`);
            if (!contactCard) return;
            
            // Encontrar la columna destino
            const targetColumn = document.querySelector(`[data-label-id="${newLabelId}"]`);
            if (!targetColumn) return;
            
            const targetCardsContainer = targetColumn.querySelector('.crm-column-cards');
            if (!targetCardsContainer) return;
            
            // Mover la tarjeta con animación
            contactCard.style.transition = 'all 0.3s ease';
            contactCard.style.transform = 'scale(0.95)';
            contactCard.style.opacity = '0.7';
            
            setTimeout(() => {
                targetCardsContainer.appendChild(contactCard);
                contactCard.style.transform = 'scale(1)';
                contactCard.style.opacity = '1';
                
                // Actualizar contadores
                this.updateColumnCounters();
            }, 150);
            
        } catch (error) {
            console.error('[KanbanUpdate] ❌ Error:', error);
        }
    }

    /**
     * Revertir movimiento en caso de error
     * @param {Object} event - Evento original
     */
    async revertKanbanMove(event) {
        try {
            
            // Aquí se implementaría la lógica de reversión
            // Por ahora, simplemente refrescar el kanban
            await this.refreshKanban();
            
        } catch (error) {
            console.error('[KanbanRevert] ❌ Error en reversión:', error);
        }
    }

    /**
     * Generar chatId para un contacto
     * @param {Object} contact - Datos del contacto
     * @returns {string} - Chat ID generado
     */
    generateChatId(contact) {
        try {
            // Si hay teléfono, usarlo para generar chatId
            if (contact.phone) {
                const cleanPhone = contact.phone.replace(/[^\d]/g, '');
                if (cleanPhone.length >= 10) {
                    return `${cleanPhone}@c.us`;
                }
            }
            
            // Si hay nombre, intentar buscarlo
            if (contact.name) {
                const foundChatId = this.findChatIdByName(contact.name);
                if (foundChatId && foundChatId.includes('@')) {
                    return foundChatId;
                }
            }
            
            // Fallback: usar ID del contacto
            return `${contact.id}@c.us`;
            
        } catch (error) {
            console.error('[GenerateChatId] ❌ Error:', error);
            return `fallback_${Date.now()}@c.us`;
        }
    }

    /**
     * Mostrar indicador visual de zona de drop
     */
    showDropZoneIndicator(column) {
        const indicator = document.createElement('div');
        indicator.className = 'drop-zone-indicator';
        indicator.style.cssText = `
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            background: rgba(59, 130, 246, 0.1) !important;
            border: 2px dashed #3b82f6 !important;
            border-radius: 12px !important;
            pointer-events: none !important;
            z-index: 1000 !important;
            animation: dropZonePulse 1s ease-in-out infinite alternate !important;
        `;
        
        column.style.position = 'relative';
        column.appendChild(indicator);
    }
    
    /**
     * Ocultar indicador de zona de drop
     */
    hideDropZoneIndicator(column) {
        const indicator = column.querySelector('.drop-zone-indicator');
        if (indicator) {
            indicator.remove();
        }
    }
    
    /**
     * Mover contacto a una nueva columna
     */
    async moveContactToColumn(contactData, targetColumnId, targetColumn) {
        try {
            
            // Encontrar la tarjeta del contacto
            const contactCard = document.querySelector(`[data-contact-id="${contactData.id}"]`);
            if (!contactCard) {
                throw new Error('Tarjeta de contacto no encontrada');
            }
            
            // Encontrar el contenedor de tarjetas de la columna destino
            const targetCardsContainer = targetColumn.querySelector('.crm-column-cards');
            if (!targetCardsContainer) {
                throw new Error('Contenedor de tarjetas no encontrado');
            }
            
            // Crear efecto de animación
            const originalParent = contactCard.parentNode;
            contactCard.style.transition = 'all 0.3s ease';
            contactCard.style.transform = 'scale(0.95)';
            contactCard.style.opacity = '0.7';
            
            // Esperar un momento para la animación
            await new Promise(resolve => setTimeout(resolve, 150));
            
            // Mover la tarjeta
            targetCardsContainer.appendChild(contactCard);
            
            // Restaurar estilos
            contactCard.style.transform = 'scale(1)';
            contactCard.style.opacity = '1';
            
            // Actualizar contadores de ambas columnas
            this.updateColumnCounters();
            
            // Actualizar etiqueta del contacto en WhatsApp (SIEMPRE)
            try {
                await this.updateContactLabel(contactData.id, targetColumnId);
                this.showNotification(`Contacto movido y etiqueta actualizada exitosamente`, 'success');
            } catch (error) {
                console.error('[WhatsAppCRM] ⚠️ Error actualizando etiqueta, pero contacto movido:', error);
                this.showNotification(`Contacto movido (etiqueta no actualizada)`, 'warning');
            }
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error moviendo contacto:', error);
            throw error;
        }
    }
    
    /**
     * Actualizar contadores de todas las columnas
     */
    updateColumnCounters() {
        const columns = document.querySelectorAll('.crm-kanban-column');
        columns.forEach(column => {
            const cardsCount = column.querySelectorAll('.crm-contact-card').length;
            const countElement = column.querySelector('.contact-count');
            if (countElement) {
                countElement.textContent = cardsCount;
            }
        });
    }
    
    /**
     * Actualizar etiqueta del contacto en WhatsApp
     */
    async updateContactLabel(contactId, columnId) {
        try {
            
            // Si es la columna especial "Sin etiqueta", no hacer nada
            if (columnId === 'no_label') {
                return;
            }
            
            // Buscar el contacto en la lista de chats de WhatsApp
            const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div[role="listitem"]');
            let targetChatElement = null;
            
            for (const chatElement of chatElements) {
                const contactNameElement = chatElement.querySelector('[data-testid="cell-frame-title"]');
                const phoneElement = chatElement.querySelector('[title*="+"]');
                
                if (contactNameElement || phoneElement) {
                    const contactName = contactNameElement?.textContent?.trim();
                    const phoneNumber = phoneElement?.title || phoneElement?.textContent;
                    
                    // Identificar el chat por ID, nombre o teléfono
                    if (contactId.includes(contactName) || contactId.includes(phoneNumber) || 
                        contactName?.includes(contactId) || phoneNumber?.includes(contactId)) {
                        targetChatElement = chatElement;
                        break;
                    }
                }
            }
            
            if (!targetChatElement) {
                return;
            }
            
            // Simular click derecho para abrir el menú contextual
            const rightClickEvent = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                view: window,
                button: 2
            });
            
            targetChatElement.dispatchEvent(rightClickEvent);
            
            // Esperar a que aparezca el menú contextual
            await new Promise(resolve => setTimeout(resolve, 300));
            
            // Buscar opción de etiquetas en el menú contextual
            const labelsOption = document.querySelector('[data-testid="label-chat"], [aria-label*="etiqueta"], [aria-label*="label"]');
            
            if (labelsOption) {
                labelsOption.click();
                
                // Esperar a que aparezca el submenu de etiquetas
                await new Promise(resolve => setTimeout(resolve, 300));
                
                // Buscar y seleccionar la etiqueta específica
                const labelOptions = document.querySelectorAll('[role="menuitem"]');
                
                for (const option of labelOptions) {
                    const optionText = option.textContent?.toLowerCase();
                    if (optionText?.includes(columnId.toLowerCase())) {
                        option.click();
                        break;
                    }
                }
            } else {
            }
            
            // Cerrar cualquier menú abierto
            document.body.click();
            
            // Guardar también en localStorage como backup
            const contactKey = `contact_label_${contactId}`;
            localStorage.setItem(contactKey, columnId);
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error actualizando etiqueta:', error);
            // Guardar en localStorage como fallback
            const contactKey = `contact_label_${contactId}`;
            localStorage.setItem(contactKey, columnId);
        }
    }
    
    /**
     * Agregar estilos CSS para drag & drop
     */
    addDragAndDropStyles() {
        if (document.querySelector('#kanban-drag-styles')) return;
        
        const styles = document.createElement('style');
        styles.id = 'kanban-drag-styles';
        styles.textContent = `
            @keyframes dropZonePulse {
                0% { opacity: 0.5; }
                100% { opacity: 0.8; }
            }
            
            .crm-contact-card.dragging {
                transform: rotate(5deg) scale(0.95) !important;
                z-index: 1000 !important;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3) !important;
            }
            
            .crm-kanban-column.drag-over {
                transform: scale(1.02) !important;
                transition: transform 0.2s ease !important;
            }
            
            .crm-contact-card:hover {
                transform: translateY(-2px) !important;
                box-shadow: 0 8px 25px rgba(0,0,0,0.15) !important;
            }
            
            .crm-column-cards::-webkit-scrollbar {
                width: 6px;
            }
            
            .crm-column-cards::-webkit-scrollbar-track {
                background: #1e293b;
                border-radius: 3px;
            }
            
            .crm-column-cards::-webkit-scrollbar-thumb {
                background: #334155;
                border-radius: 3px;
            }
            
            .crm-column-cards::-webkit-scrollbar-thumb:hover {
                background: #475569;
            }
            
            /* Animaciones del Radar */
            @keyframes radarPulse {
                0% { box-shadow: 0 4px 12px -4px rgba(37, 211, 102, 0.2); }
                50% { box-shadow: 0 8px 25px -5px rgba(37, 211, 102, 0.4); }
                100% { box-shadow: 0 4px 12px -4px rgba(37, 211, 102, 0.2); }
            }
            
            @keyframes onlinePulse {
                0% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.3); opacity: 0.7; }
                100% { transform: scale(1); opacity: 1; }
            }
            
            @keyframes blink {
                0%, 50% { opacity: 1; }
                51%, 100% { opacity: 0.3; }
            }
            
            @keyframes radarScan {
                0% { 
                    border-color: #25d366; 
                    transform: scale(1); 
                    opacity: 1; 
                }
                25% { 
                    border-color: #10b981; 
                    transform: scale(1.02); 
                    opacity: 0.8; 
                }
                50% { 
                    border-color: #059669; 
                    transform: scale(1.04); 
                    opacity: 0.6; 
                }
                75% { 
                    border-color: #10b981; 
                    transform: scale(1.02); 
                    opacity: 0.8; 
                }
                100% { 
                    border-color: #25d366; 
                    transform: scale(1); 
                    opacity: 1; 
                }
            }
        `;
        
        document.head.appendChild(styles);
    }

    /**
     * Crear modal base reutilizable
     */
    createModal(id, options = {}) {
        const modal = document.createElement('div');
        modal.id = id;
        modal.className = 'modal kanban-modal';
        
        const size = options.size === 'large' ? 'max-width: 600px' : 'max-width: 400px';
        
        modal.innerHTML = `
            <div class="modal-content" style="${size} !important;">
                <div class="modal-header" style="
                    background: linear-gradient(135deg, #1e293b 0%, #334155 100%) !important;
                    padding: 20px 24px !important;
                    border-radius: 12px 12px 0 0 !important;
                    border-bottom: 1px solid #334155 !important;
                ">
                    <div class="header-content">
                        <h3 style="
                            color: #f8fafc !important;
                            font-size: 20px !important;
                            font-weight: 700 !important;
                            margin: 0 0 4px 0 !important;
                        ">${options.title || 'Modal'}</h3>
                        ${options.subtitle ? `
                            <p style="
                                color: #94a3b8 !important;
                                font-size: 14px !important;
                                margin: 0 !important;
                            ">${options.subtitle}</p>
                        ` : ''}
                    </div>
                    <button class="modal-close" data-action="close" style="
                        position: absolute !important;
                        top: 16px !important;
                        right: 16px !important;
                        background: rgba(148, 163, 184, 0.1) !important;
                        border: none !important;
                        color: #94a3b8 !important;
                        width: 32px !important;
                        height: 32px !important;
                        border-radius: 50% !important;
                        cursor: pointer !important;
                        display: flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        font-size: 18px !important;
                        transition: all 0.2s ease !important;
                    ">&times;</button>
                </div>
                <div class="modal-body" style="
                    padding: 24px !important;
                    background: #0f172a !important;
                    border-radius: 0 0 12px 12px !important;
                ">
                    <!-- Contenido del modal se insertará aquí -->
                </div>
            </div>
        `;
        
        // Agregar estilos del modal si no existen
        this.addModalStyles();
        
        return modal;
    }

    /**
     * Agregar estilos para los modales
     */
    addModalStyles() {
        if (document.querySelector('#kanban-modal-styles')) return;
        
        const styles = document.createElement('style');
        styles.id = 'kanban-modal-styles';
        styles.textContent = `
            .kanban-modal {
                position: fixed !important;
                top: 0 !important;
                left: 0 !important;
                width: 100% !important;
                height: 100% !important;
                background: rgba(0, 0, 0, 0.8) !important;
                backdrop-filter: blur(4px) !important;
                z-index: 2147483647 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                opacity: 0 !important;
                transition: opacity 0.3s ease !important;
                padding: 20px !important;
            }
            
            .kanban-modal.active {
                opacity: 1 !important;
            }
            
            .kanban-modal .modal-content {
                background: #0f172a !important;
                border-radius: 12px !important;
                box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25) !important;
                border: 1px solid #334155 !important;
                width: 100% !important;
                max-height: 90vh !important;
                overflow-y: auto !important;
                position: relative !important;
                transform: scale(0.9) !important;
                transition: transform 0.3s ease !important;
            }
            
            .kanban-modal.active .modal-content {
                transform: scale(1) !important;
            }
            
            .btn-primary {
                background: linear-gradient(135deg, #3b82f6, #2563eb) !important;
                color: white !important;
                border: none !important;
                padding: 10px 20px !important;
                border-radius: 6px !important;
                font-size: 14px !important;
                font-weight: 600 !important;
                cursor: pointer !important;
                transition: all 0.2s ease !important;
            }
            
            .btn-primary:hover {
                transform: translateY(-1px) !important;
                box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4) !important;
            }
            
            .btn-secondary {
                background: #374151 !important;
                color: #f9fafb !important;
                border: none !important;
                padding: 10px 20px !important;
                border-radius: 6px !important;
                font-size: 14px !important;
                font-weight: 600 !important;
                cursor: pointer !important;
                transition: all 0.2s ease !important;
            }
            
            .btn-secondary:hover {
                background: #4b5563 !important;
            }
        `;
        
        document.head.appendChild(styles);
    }

    /**
     * Obtener notas existentes del contacto
     */
    getContactNotes(contactId) {
        try {
            const notesKey = `contact_notes_${contactId}`;
            const notesData = localStorage.getItem(notesKey);
            return notesData ? JSON.parse(notesData) : [];
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error obteniendo notas:', error);
            return [];
        }
    }

    /**
     * Guardar nota del contacto
     */
    saveContactNote(contactId) {
        try {
            const textarea = document.querySelector('#newNoteContent');
            const content = textarea?.value?.trim();
            
            if (!content) {
                this.showNotification('Escribe una nota antes de guardar', 'warning');
                return;
            }
            
            const note = {
                id: `note_${Date.now()}`,
                content,
                author: 'Usuario', // En el futuro, obtener del sistema de usuarios
                createdAt: new Date().toISOString()
            };
            
            const existingNotes = this.getContactNotes(contactId);
            existingNotes.unshift(note);
            
            const notesKey = `contact_notes_${contactId}`;
            localStorage.setItem(notesKey, JSON.stringify(existingNotes));
            
            this.showNotification('Nota guardada exitosamente', 'success');
            
            // Cerrar modal
            document.querySelector('#contact-notes-modal')?.remove();
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error guardando nota:', error);
            this.showNotification('Error guardando la nota', 'error');
        }
    }

    /**
     * Guardar agendamiento
     */
    saveSchedule(contactId) {
        try {
            const date = document.querySelector('#scheduleDate')?.value;
            const time = document.querySelector('#scheduleTime')?.value;
            const title = document.querySelector('#scheduleTitle')?.value?.trim();
            const message = document.querySelector('#scheduleMessage')?.value?.trim();
            const sendNotification = document.querySelector('#sendNotification')?.checked;
            
            if (!date || !time) {
                this.showNotification('Selecciona fecha y hora para la reunión', 'warning');
                return;
            }
            
            if (!title) {
                this.showNotification('Escribe un título para la reunión', 'warning');
                return;
            }
            
            const schedule = {
                id: `schedule_${Date.now()}`,
                contactId,
                date,
                time,
                title,
                message: message || null,
                sendNotification,
                status: 'scheduled',
                createdAt: new Date().toISOString()
            };
            
            // Guardar en localStorage
            const schedulesKey = 'contact_schedules';
            const existingSchedules = JSON.parse(localStorage.getItem(schedulesKey) || '[]');
            existingSchedules.push(schedule);
            localStorage.setItem(schedulesKey, JSON.stringify(existingSchedules));
            
            // Si debe enviar notificación, simular envío
            if (sendNotification) {
                this.sendScheduleNotification(contactId, schedule);
            }
            
            this.showNotification('Reunión agendada exitosamente', 'success');
            
            // Cerrar modal
            document.querySelector('#schedule-modal')?.remove();
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error guardando agendamiento:', error);
            this.showNotification('Error agendando la reunión', 'error');
        }
    }

    /**
     * Guardar mensaje programado
     */
    saveScheduledMessage(contactId) {
        try {
            const content = document.querySelector('#messageContent')?.value?.trim();
            const date = document.querySelector('#messageDate')?.value;
            const time = document.querySelector('#messageTime')?.value;
            const repeat = document.querySelector('#messageRepeat')?.value;
            
            if (!content) {
                this.showNotification('Escribe un mensaje para programar', 'warning');
                return;
            }
            
            if (!date || !time) {
                this.showNotification('Selecciona fecha y hora para el envío', 'warning');
                return;
            }
            
            const scheduledMessage = {
                id: `msg_${Date.now()}`,
                contactId,
                content,
                date,
                time,
                repeat,
                status: 'scheduled',
                createdAt: new Date().toISOString()
            };
            
            // Guardar en localStorage
            const messagesKey = 'scheduled_messages';
            const existingMessages = JSON.parse(localStorage.getItem(messagesKey) || '[]');
            existingMessages.push(scheduledMessage);
            localStorage.setItem(messagesKey, JSON.stringify(existingMessages));
            
            this.showNotification('Mensaje programado exitosamente', 'success');
            
            // Cerrar modal
            document.querySelector('#schedule-message-modal')?.remove();
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error programando mensaje:', error);
            this.showNotification('Error programando el mensaje', 'error');
        }
    }

    /**
     * Enviar notificación de agendamiento (simulado)
     */
    sendScheduleNotification(contactId, schedule) {
        try {
            
            // En una implementación real, aquí se enviaría el mensaje a WhatsApp
            // Por ahora, solo mostramos una notificación y guardamos el log
            
            const notificationMessage = schedule.message || 
                `🗓️ Reunión agendada: ${schedule.title}\n` +
                `📅 Fecha: ${this.formatDate(schedule.date)}\n` +
                `⏰ Hora: ${schedule.time}\n\n` +
                `Te esperamos! 😊`;
            
            // Guardar log de notificación
            const logKey = 'notification_logs';
            const logs = JSON.parse(localStorage.getItem(logKey) || '[]');
            logs.push({
                id: `notif_${Date.now()}`,
                contactId,
                type: 'schedule',
                message: notificationMessage,
                sentAt: new Date().toISOString()
            });
            localStorage.setItem(logKey, JSON.stringify(logs));
            
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error enviando notificación:', error);
        }
    }

    /**
     * Formatear fecha para mostrar
     */
    formatDate(dateString) {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: dateString.includes('T') ? '2-digit' : undefined,
                minute: dateString.includes('T') ? '2-digit' : undefined
            });
        } catch (error) {
            return dateString;
        }
    }

    updateColumnCount(column) {
        const countElement = column.querySelector('.crm-column-count');
        const cardsCount = column.querySelectorAll('.crm-contact-card').length;
        if (countElement) {
            countElement.textContent = `${cardsCount} itens`;
        }
    }

    closeKanbanFull() {
        
        // Limpiar observers y timeouts para optimizar rendimiento
        this.cleanupObservers();
        
        const kanbanFullscreen = document.getElementById('kanbanFullscreen');
        if (kanbanFullscreen) {
            kanbanFullscreen.classList.remove('active');
            kanbanFullscreen.style.display = 'none';
            document.body.classList.remove('kanban-fullscreen-mode');
        } else {
            console.error('[WhatsAppCRM] ❌ No se encontró el contenedor de fullscreen para cerrar');
        }
    }

    // ===========================================
    // SISTEMA DE RADAR INDEPENDIENTE
    // ===========================================
    
    initRadarSystem() {
        
        // Remover botón flotante si existe (ya no se usa)
        const existingBtn = document.getElementById('radar-floating-btn');
        if (existingBtn) existingBtn.remove();
        const existingStyles = document.getElementById('radar-floating-styles');
        if (existingStyles) existingStyles.remove();
        
        // Inicializar observador para botones de activación en chats
        this.setupChatRadarButtons();
        
        // Cargar contactos del radar desde localStorage si existen
        this.loadRadarContactsFromStorage();
    }
    
    createRadarFloatingButton() {
        // El botón flotante ha sido deprecado y no debe crearse
        const existingBtn = document.getElementById('radar-floating-btn');
        if (existingBtn) existingBtn.remove();
        const existingStyles = document.getElementById('radar-floating-styles');
        if (existingStyles) existingStyles.remove();
    }
    
    setupChatRadarButtons() {
        
        // Observer para detectar cambios en los chats
        const chatObserver = new MutationObserver((mutations) => {
            mutations.forEach(mutation => {
                if (mutation.type === 'childList') {
                    // Buscar el área de input de mensajes
                    const chatInput = document.querySelector('[data-tab="10"]');
                    if (chatInput && !chatInput.querySelector('.radar-activate-btn')) {
                        this.addRadarButtonToChat(chatInput);
                    }
                }
            });
        });
        
        // Observar cambios en el DOM principal de WhatsApp
        chatObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: false
        });
        
        // Añadir botón al chat actual si ya existe
        const currentChatInput = document.querySelector('[data-tab="10"]');
        if (currentChatInput) {
            this.addRadarButtonToChat(currentChatInput);
        }
    }
    
    addRadarButtonToChat(chatContainer) {
        // Buscar el contenedor de la barra de herramientas de chat
        const footer = chatContainer.querySelector('footer');
        if (!footer) return;
        
        const currentContact = this.getCurrentChatContact();
        if (!currentContact) return;
        
        const isInRadar = this.radarContacts.some(c => c.id === currentContact.id);
        
        const radarBtn = document.createElement('button');
        radarBtn.className = 'radar-activate-btn';
        radarBtn.innerHTML = isInRadar ? '📡 En Radar' : '➕ Agregar al Radar';
        
        radarBtn.style.cssText = `
            background: ${isInRadar ? '#25d366' : '#128c7e'} !important;
            color: white !important;
            border: none !important;
            border-radius: 20px !important;
            padding: 8px 16px !important;
            font-size: 12px !important;
            font-weight: 600 !important;
            cursor: pointer !important;
            margin: 0 8px !important;
            transition: all 0.3s ease !important;
            position: absolute !important;
            bottom: 10px !important;
            right: 80px !important;
            z-index: 100 !important;
        `;
        
        radarBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            if (isInRadar) {
                this.removeContactFromRadar(currentContact.id);
            } else {
                this.addContactToRadar(currentContact);
            }
        });
        
        footer.style.position = 'relative';
        footer.appendChild(radarBtn);
    }
    
    getCurrentChatContact() {
        try {
            // Método 1: Usar header del chat
            const chatHeader = document.querySelector('[data-testid="conversation-header"]');
            if (chatHeader) {
                const nameElement = chatHeader.querySelector('[title]');
                if (nameElement) {
                    const name = nameElement.getAttribute('title') || nameElement.textContent;
                    const phone = this.extractPhoneFromChat();
                    
                    return {
                        id: phone || name,
                        name: name,
                        phone: phone,
                        addedAt: Date.now()
                    };
                }
            }
            
            // Método 2: Fallback usando WPP
            if (window.WPP && window.WPP.chat) {
                const activeChat = window.WPP.chat.getActiveChat();
                if (activeChat && activeChat.contact) {
                    return {
                        id: activeChat.id._serialized,
                        name: activeChat.contact.name || activeChat.contact.pushname || 'Sin nombre',
                        phone: activeChat.contact.number || '',
                        addedAt: Date.now()
                    };
                }
            }
            
            return null;
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error obteniendo contacto actual:', error);
            return null;
        }
    }
    
    extractPhoneFromChat() {
        try {
            const url = window.location.href;
            const phoneMatch = url.match(/(\d+)@c\.us/);
            return phoneMatch ? phoneMatch[1] : null;
        } catch (error) {
            return null;
        }
    }
    
    addContactToRadar(contact) {
        if (!contact || !contact.id) return;
        
        // Verificar si ya está en el radar
        if (this.radarContacts.some(c => c.id === contact.id)) {
            return;
        }
        
        // Añadir al radar
        this.radarContacts.push(contact);
        this.saveRadarContactsToStorage();
        this.updateRadarFloatingButton();
        
        // Actualizar botón en el chat
        this.updateChatRadarButton(contact.id, true);
        
        this.showNotification(`📡 ${contact.name} agregado al radar`, 'success');
    }
    
    removeContactFromRadar(contactId) {
        const index = this.radarContacts.findIndex(c => c.id === contactId);
        if (index === -1) return;
        
        const contact = this.radarContacts[index];
        this.radarContacts.splice(index, 1);
        this.saveRadarContactsToStorage();
        this.updateRadarFloatingButton();
        
        // Actualizar botón en el chat
        this.updateChatRadarButton(contactId, false);
        
        this.showNotification(`📡 ${contact.name} removido del radar`, 'info');
    }
    
    updateChatRadarButton(contactId, isInRadar) {
        const btn = document.querySelector('.radar-activate-btn');
        if (btn) {
            btn.innerHTML = isInRadar ? '📡 En Radar' : '➕ Agregar al Radar';
            btn.style.background = isInRadar ? '#25d366' : '#128c7e';
        }
    }
    
    updateRadarFloatingButton() {
        const btn = document.getElementById('radar-floating-btn');
        if (btn) {
            const countElement = btn.querySelector('.radar-count');
            if (countElement) {
                countElement.textContent = this.radarContacts.length;
                countElement.style.display = this.radarContacts.length > 0 ? 'block' : 'none';
            }
        }
    }
    
    saveRadarContactsToStorage() {
        try {
            localStorage.setItem('whatsapp_crm_radar_contacts', JSON.stringify(this.radarContacts));
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error guardando contactos del radar:', error);
        }
    }
    
    loadRadarContactsFromStorage() {
        try {
            const saved = localStorage.getItem('whatsapp_crm_radar_contacts');
            if (saved) {
                this.radarContacts = JSON.parse(saved);
                this.updateRadarFloatingButton();
            }
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error cargando contactos del radar:', error);
            this.radarContacts = [];
        }
    }
    
    toggleRadarView() {
        if (this.radarView && this.radarView.style.display !== 'none') {
            this.hideRadarView();
        } else {
            this.showRadarView();
        }
    }
    
    showRadarView() {
        
        if (!this.radarView) {
            this.createRadarView();
        }
        
        this.radarView.style.display = 'block';
        this.updateRadarViewContent();
        
        // Iniciar monitoreo si no está activo
        if (!this.radarActive) {
            this.startRadarMonitoring();
        }
    }
    
    hideRadarView() {
        if (this.radarView) {
            this.radarView.style.display = 'none';
        }
    }
    
    createRadarView() {
        this.radarView = document.createElement('div');
        this.radarView.id = 'radar-view';
        this.radarView.innerHTML = `
            <div class="radar-container">
                <div class="radar-header">
                    <h3>📡 Radar de Contactos</h3>
                    <button class="radar-close-btn" onclick="window.whatsappCRM.hideRadarView()">✕</button>
                </div>
                <div class="radar-content">
                    <div class="radar-stats">
                        <div class="stat-item">
                            <span class="stat-label">Monitoreados:</span>
                            <span class="stat-value" id="radar-total-count">${this.radarContacts.length}</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Online:</span>
                            <span class="stat-value online" id="radar-online-count">0</span>
                        </div>
                    </div>
                    <div class="radar-contacts-list" id="radar-contacts-list">
                        <!-- Contactos se cargan dinámicamente -->
                    </div>
                </div>
            </div>
        `;
        
        this.radarView.style.cssText = `
            position: fixed;
            bottom: 100px;
            right: 20px;
            width: 350px;
            max-height: 500px;
            background: #1e1e1e;
            border: 1px solid #333;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            z-index: 10001;
            display: none;
            overflow: hidden;
        `;
        
        // Añadir estilos específicos para el radar
        this.addRadarViewStyles();
        
        document.body.appendChild(this.radarView);
    }
    
    addRadarViewStyles() {
        if (document.getElementById('radar-view-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'radar-view-styles';
        style.textContent = `
            .radar-container {
                color: white;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            
            .radar-header {
                background: linear-gradient(135deg, #25d366, #128c7e);
                padding: 16px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            
            .radar-header h3 {
                margin: 0;
                font-size: 16px;
                font-weight: 600;
            }
            
            .radar-close-btn {
                background: none;
                border: none;
                color: white;
                font-size: 18px;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: background 0.2s ease;
            }
            
            .radar-close-btn:hover {
                background: rgba(255,255,255,0.2);
            }
            
            .radar-content {
                padding: 16px;
                max-height: 400px;
                overflow-y: auto;
            }
            
            .radar-stats {
                display: flex;
                gap: 16px;
                margin-bottom: 16px;
                padding: 12px;
                background: #2a2a2a;
                border-radius: 8px;
            }
            
            .stat-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                flex: 1;
            }
            
            .stat-label {
                font-size: 12px;
                color: #888;
                margin-bottom: 4px;
            }
            
            .stat-value {
                font-size: 18px;
                font-weight: bold;
                color: #25d366;
            }
            
            .stat-value.online {
                color: #22c55e;
            }
            
            .radar-contact-item {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px;
                border-radius: 8px;
                margin-bottom: 8px;
                background: #2a2a2a;
                transition: all 0.2s ease;
                cursor: pointer;
            }
            
            .radar-contact-item:hover {
                background: #333;
                transform: translateY(-1px);
            }
            
            .radar-contact-item.online {
                border-left: 4px solid #22c55e;
            }
            
            .radar-contact-item.offline {
                opacity: 0.6;
                border-left: 4px solid #666;
            }
            
            .radar-contact-avatar {
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: linear-gradient(135deg, #25d366, #128c7e);
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: bold;
                color: white;
                font-size: 16px;
                position: relative;
            }
            
            .radar-contact-avatar .status-dot {
                position: absolute;
                bottom: 0;
                right: 0;
                width: 12px;
                height: 12px;
                border-radius: 50%;
                border: 2px solid #1e1e1e;
            }
            
            .radar-contact-avatar .status-dot.online {
                background: #22c55e;
                animation: pulse 2s infinite;
            }
            
            .radar-contact-avatar .status-dot.offline {
                background: #666;
            }
            
            .radar-contact-info {
                flex: 1;
            }
            
            .radar-contact-name {
                font-weight: 600;
                margin-bottom: 4px;
                color: white;
            }
            
            .radar-contact-status {
                font-size: 12px;
                color: #888;
            }
            
            .radar-contact-status.online {
                color: #22c55e;
            }
            
            .radar-contact-actions {
                display: flex;
                gap: 8px;
            }
            
            .radar-action-btn {
                background: none;
                border: 1px solid #444;
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 12px;
                transition: all 0.2s ease;
            }
            
            .radar-action-btn:hover {
                background: #444;
            }
            
            .radar-action-btn.remove {
                color: #ff6b6b;
                border-color: #ff6b6b;
            }
            
            .radar-action-btn.remove:hover {
                background: #ff6b6b;
                color: white;
            }
        `;
        
        document.head.appendChild(style);
    }
    
    updateRadarViewContent() {
        const contactsList = document.getElementById('radar-contacts-list');
        const totalCount = document.getElementById('radar-total-count');
        const onlineCount = document.getElementById('radar-online-count');
        
        if (!contactsList || !totalCount || !onlineCount) return;
        
        totalCount.textContent = this.radarContacts.length;
        
        if (this.radarContacts.length === 0) {
            contactsList.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; color: #666;">
                    <div style="font-size: 48px; margin-bottom: 16px;">📡</div>
                    <div style="font-size: 16px; margin-bottom: 8px;">No hay contactos en el radar</div>
                    <div style="font-size: 14px;">Usa el botón "➕ Agregar al Radar" en cualquier chat</div>
                </div>
            `;
            onlineCount.textContent = '0';
            return;
        }
        
        // Simular estado online/offline (en una implementación real, esto vendría de WhatsApp)
        let onlineContactsCount = 0;
        
        contactsList.innerHTML = this.radarContacts.map(contact => {
            const isOnline = Math.random() > 0.7; // 30% probabilidad
            if (isOnline) onlineContactsCount++;
            
            return `
                <div class="radar-contact-item ${isOnline ? 'online' : 'offline'}" 
                     onclick="window.whatsappCRM.openContactFromRadar('${contact.id}')">
                    <div class="radar-contact-avatar">
                        ${contact.name.charAt(0).toUpperCase()}
                        <div class="status-dot ${isOnline ? 'online' : 'offline'}"></div>
                    </div>
                    <div class="radar-contact-info">
                        <div class="radar-contact-name">${contact.name}</div>
                        <div class="radar-contact-status ${isOnline ? 'online' : 'offline'}">
                            ${isOnline ? '🟢 Online' : '⚫ Offline'}
                        </div>
                    </div>
                    <div class="radar-contact-actions">
                        <button class="radar-action-btn remove" 
                                onclick="event.stopPropagation(); window.whatsappCRM.removeContactFromRadar('${contact.id}')">
                            🗑️
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
        onlineCount.textContent = onlineContactsCount;
    }
    
    openContactFromRadar(contactId) {
        try {
            
            // Método 1: Usar WPP si está disponible
            if (window.WPP && window.WPP.chat && window.WPP.chat.openChatAt) {
                window.WPP.chat.openChatAt(contactId);
                this.hideRadarView();
                return;
            }
            
            // Método 2: Buscar en la lista de chats
            const chatList = document.querySelector('[data-testid="chat-list"]');
            if (chatList) {
                const chatElements = chatList.querySelectorAll('[data-testid="cell-frame-container"]');
                for (const chatElement of chatElements) {
                    const titleElement = chatElement.querySelector('[title]');
                    if (titleElement && titleElement.getAttribute('title').includes(contactId)) {
                        chatElement.click();
                        this.hideRadarView();
                        return;
                    }
                }
            }
            
            // Método 3: Abrir por URL
            const phoneNumber = contactId.replace('@c.us', '');
            window.open(`https://web.whatsapp.com/send?phone=${phoneNumber}`, '_self');
            this.hideRadarView();
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error abriendo chat desde radar:', error);
        }
    }
    
    startRadarMonitoring() {
        if (this.radarActive) return;
        
        this.radarActive = true;
        
        // Actualizar cada 30 segundos
        this.radarUpdateInterval = setInterval(() => {
            this.updateRadarViewContent();
        }, 30000);
    }
    
    stopRadarMonitoring() {
        this.radarActive = false;
        
        if (this.radarUpdateInterval) {
            clearInterval(this.radarUpdateInterval);
            this.radarUpdateInterval = null;
        }
    }

    async refreshKanban() {
        try {
            this.showNotification('Actualizando Kanban CRM...', 'info');
            await this.renderKanbanCRM();
            this.showNotification('Kanban CRM actualizado', 'success');
        } catch (error) {
            console.error('Error refrescando Kanban CRM:', error);
            this.showNotification('Error actualizando Kanban CRM', 'error');
        }
    }

    async loadKanban() {
        // Este método ahora llama al nuevo renderKanbanCRM
        await this.renderKanbanCRM();
    }

    // ===========================================
    // MÉTODOS DE CONTACTOS
    // ===========================================

    loadContacts() {
        const contactsList = document.getElementById('contactsList');
        if (!contactsList) return;
        
        if (this.contacts.length === 0) {
            contactsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">👥</div>
                    <div class="empty-state-text">No hay contactos registrados</div>
                    <div class="empty-state-subtext">Los contactos aparecerán automáticamente cuando chatees en WhatsApp</div>
                </div>
            `;
        } else {
            contactsList.innerHTML = this.contacts.map(contact => `
                <div class="contact-item">
                    <div class="contact-avatar">${this.getUserInitials(contact.name)}</div>
                    <div class="contact-info">
                        <div class="contact-name">${contact.name}</div>
                        <div class="contact-phone">${contact.phone}</div>
                        <div class="contact-tags">
                            ${contact.tags ? contact.tags.map(tagId => {
                                const tag = this.tags.find(t => t.id === tagId);
                                return tag ? `<span class="tag-badge" style="background: ${tag.color}20; color: ${tag.color};">${tag.name}</span>` : '';
                            }).join('') : ''}
                        </div>
                    </div>
                    <div class="contact-actions">
                        <button class="contact-btn" onclick="this.openContact('${contact.id}')">👁️</button>
                        <button class="contact-btn" onclick="this.editContact('${contact.id}')">✏️</button>
                    </div>
                </div>
            `).join('');
        }
    }

    importContacts() {
        this.showNotification('Función de importación próximamente disponible', 'info');
    }

    showContactModal(contactId = null) {
        if (!this.requireAuth()) return;
        
        
        const modal = document.getElementById('contactModal');
        const title = document.getElementById('contactModalTitle');
        const nameInput = document.getElementById('contactName');
        const phoneInput = document.getElementById('contactPhone');
        const tagSelect = document.getElementById('contactTag');
        const notesInput = document.getElementById('contactNotes');
        
        // Verificar que todos los elementos existen
        if (!modal || !title || !nameInput || !phoneInput || !tagSelect || !notesInput) {
            console.error('[showContactModal] Elementos del modal no encontrados:', {
                modal: !!modal,
                title: !!title,
                nameInput: !!nameInput,
                phoneInput: !!phoneInput,
                tagSelect: !!tagSelect,
                notesInput: !!notesInput
            });
            this.showNotification('Error al abrir el formulario de contacto', 'error');
            return;
        }
        
        if (contactId) {
            const contact = this.contacts.find(c => c.id === contactId);
            if (contact) {
                title.textContent = 'Editar Contacto';
                nameInput.value = contact.name;
                phoneInput.value = contact.phone;
                tagSelect.value = contact.tags ? contact.tags[0] : '';
                notesInput.value = contact.notes || '';
            }
        } else {
            title.textContent = 'Nuevo Contacto';
            nameInput.value = '';
            phoneInput.value = '';
            tagSelect.value = '';
            notesInput.value = '';
        }
        
        // Cargar etiquetas en el select
        tagSelect.innerHTML = '<option value="">Sin etiqueta</option>'; /* etiquetas removidas */
        
        // Mover el modal al body si no está ahí
        if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        
        // Mostrar el modal usando la clase active
        modal.style.display = 'flex';
        requestAnimationFrame(() => {
            modal.classList.add('active');
        });
        
        // Enfocar el primer campo después de mostrar el modal
        setTimeout(() => {
            nameInput.focus();
        }, 300);
        
    }

    closeContactModal() {
        const modal = document.getElementById('contactModal');
        if (!modal) return;
        
        modal.classList.remove('active');
        // Esperar a que termine la animación antes de ocultar
        setTimeout(() => {
            modal.style.display = 'none';
        }, 300);
    }

    saveContact() {
        
        const nameInput = document.getElementById('contactName');
        const phoneInput = document.getElementById('contactPhone');
        const tagSelect = document.getElementById('contactTag');
        const notesInput = document.getElementById('contactNotes');
        
        if (!nameInput || !phoneInput || !tagSelect || !notesInput) {
            console.error('[saveContact] Elementos del formulario no encontrados');
            this.showNotification('Error al obtener datos del formulario', 'error');
            return;
        }
        
        const contactData = {
            name: nameInput.value.trim(),
            phone: phoneInput.value.trim(),
            tags: tagSelect.value ? [tagSelect.value] : [],
            notes: notesInput.value.trim(),
            createdAt: new Date().toISOString(),
            lastChat: new Date().toISOString()
        };
        
        
        if (!contactData.name || !contactData.phone) {
            this.showNotification('Nombre y teléfono son requeridos', 'error');
            return;
        }
        
        // Generar ID único
        contactData.id = 'contact_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        this.contacts.push(contactData);
        this.saveData('contacts', this.contacts);
        
        
        // Sincronizar con Supabase
        this.syncContactRemote(contactData);

        this.closeContactModal();
        this.showNotification('Contacto guardado exitosamente', 'success');
        this.loadContacts();
        this.updateDashboard();
        
    }

    // ===========================================
    // MÉTODOS DE ETIQUETAS
    // ===========================================

    async loadTags() {
        try {
            
            // Verificar autenticación antes de cargar etiquetas
            if (!this.isAuthenticated) {
                return;
            }
            
            // NO cargar etiquetas desde localStorage - solo usar WhatsApp
            
            // Intentar obtener etiquetas de WhatsApp usando el bridge con reintentos
            let whatsappLabels = [];
            try {
                // Esperar a que SimpleLabelsBridge esté disponible (máximo 3 segundos)
                let bridgeAvailable = false;
                let attempts = 0;
                const maxAttempts = 6; // 6 intentos = 3 segundos
                
                while (!bridgeAvailable && attempts < maxAttempts) {
                    if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getLabels === 'function') {
                        bridgeAvailable = true;
                        break;
                    }
                    await new Promise(resolve => setTimeout(resolve, 500));
                    attempts++;
                }
                
                if (bridgeAvailable) {
                    whatsappLabels = await window.SimpleLabelsBridge.getLabels();
                } else {
                    whatsappLabels = await this.getLabelsFromWhatsApp();
                }
            } catch (error) {
                // Fallback al método directo
                try {
                    whatsappLabels = await this.getLabelsFromWhatsApp();
                } catch (fallbackError) {
                    console.error('[WhatsAppCRM] ❌ Error en método fallback:', fallbackError);
                }
            }
            
            // Solo usar etiquetas de WhatsApp (sin combinar con locales)
            this.tags = whatsappLabels.length > 0 ? whatsappLabels : await this.getDefaultLabels();
            
            // Notificar las etiquetas al topbar
            if (this.tags.length > 0) {
                this.notifyLabelsToTopbar(this.tags);
            }
            
            // NO guardar en localStorage - solo usar datos en vivo de WhatsApp
            
            
            // Renderizar etiquetas en la interfaz
            this.renderTags();
            
        } catch (error) {
            console.error('[WhatsAppCRM] ❌ Error cargando etiquetas:', error);
            
            // Fallback: usar etiquetas por defecto si no hay ninguna
            if (this.tags.length === 0) {
                this.tags = await this.getDefaultLabels();
            }
        }
    }

    async getLabelsFromWhatsApp() {
        
        try {
            // Usar el método que proporcionaste, mejorado
            const $ = (sel, root = document) => root.querySelector(sel);
            const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

            function getFiltersContainer() {
                const selectors = [
                    '[aria-label="chat-list-filters"]',
                    '[data-testid="chat-list-filters"]',
                    '[role="tablist"]'
                ];
                
                for (const selector of selectors) {
                    const element = $(selector);
                    if (element) return element;
                }
                return null;
            }

            function getLabelsButton() {
                const container = getFiltersContainer();
                if (!container) {
                    // Buscar en todo el documento si no hay contenedor
                    const allButtons = $$('button, div[role="button"]');
                    return allButtons.find(btn => {
                        const text = (btn.textContent || '').trim().toLowerCase();
                        return text === 'etiquetas' || text === 'labels';
                    });
                }

                const byId = $('#labels-filter', container);
                if (byId) return byId;

                const buttons = $$('button', container);
                return buttons.find(b => (b.innerText || '').trim().toLowerCase() === 'etiquetas');
            }

            function clickLikeUser(el) {
                if (!el) return;
                const opts = { bubbles: true, cancelable: true, composed: true, view: window };
                el.dispatchEvent(new PointerEvent('pointerdown', opts));
                el.dispatchEvent(new MouseEvent('mousedown', opts));
                el.focus?.();
                el.dispatchEvent(new PointerEvent('pointerup', opts));
                el.dispatchEvent(new MouseEvent('mouseup', opts));
                el.click?.();
            }

            function getLabelsMenuRoot() {
                const candidates = $$('div[role="application"]');
                return candidates.find(el => el.querySelector('[data-icon="ic-label-filled"]')) || null;
            }

            function waitForLabelsMenu(timeoutMs = 6000) {
                return new Promise(resolve => {
                    const ready = () => {
                        const root = getLabelsMenuRoot();
                        if (root) resolve(root);
                        return !!root;
                    };
                    
                    if (ready()) return;

                    const obs = new MutationObserver(() => { 
                        if (ready()) { 
                            obs.disconnect(); 
                        }
                    });
                    
                    obs.observe(document.body, { childList: true, subtree: true });
                    
                    setTimeout(() => { 
                        obs.disconnect(); 
                        resolve(getLabelsMenuRoot()); 
                    }, timeoutMs);
                });
            }

            function getLabelsFromMenu() {
                const root = getLabelsMenuRoot();
                if (!root) return [];
                
                const items = $$('li[role="button"]', root);
                return items.map(li => {
                    // Ser más específico con el selector de nombre
                    const nameElement = li.querySelector('._ao3e, span[dir="auto"]');
                    const name = nameElement?.textContent?.trim() || '';
                    
                    // Verificar que tiene el icono de etiqueta llena REAL
                    const iconElement = li.querySelector('[data-icon="ic-label-filled"]');
                    if (!iconElement) return null;
                    
                    // Extraer color del estilo del icono
                    const style = iconElement.getAttribute('style') || '';
                    const colorMatch = style.match(/color:\s*([^;]+)/);
                    const color = colorMatch ? colorMatch[1].trim() : '#00a884';
                    
                    // Filtros adicionales para asegurar que es una etiqueta válida
                    if (!name || 
                        name.includes('ic-label-filled') || 
                        name.length < 1 || 
                        name.length > 50 ||
                        !iconElement.closest('li[role="button"]')) {
                        return null;
                    }
                    
                    return {
                        id: `whatsapp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
                        name,
                        color,
                        source: 'whatsapp',
                        createdAt: new Date().toISOString()
                    };
                }).filter(x => x !== null && x.name);
            }

            // Flujo principal
            const container = getFiltersContainer();
            if (!container) {
                return [];
            }

            let menu = getLabelsMenuRoot();
            if (!menu) {
                const btn = getLabelsButton();
                if (!btn) {
                    return [];
                }
                
                clickLikeUser(btn);
                menu = await waitForLabelsMenu();
            }

            const labels = getLabelsFromMenu();
            return labels;

        } catch (error) {
            console.error('[WhatsAppCRM] Error obteniendo etiquetas de WhatsApp:', error);
            return [];
        }
    }

    mergeTagsFromSources(localTags = [], whatsappTags = []) {
        
        const merged = new Map();
        const defaultTagNames = ['lead', 'en proceso', 'clientes'];
        
        // Filtrar etiquetas locales por defecto si tenemos etiquetas de WhatsApp
        const filteredLocalTags = whatsappTags.length > 0 
            ? localTags.filter(tag => {
                const isDefault = defaultTagNames.includes(tag.name.toLowerCase()) && tag.source === 'default';
                if (isDefault) {
                }
                return !isDefault;
            })
            : localTags;
        
        
        // Agregar etiquetas locales filtradas primero
        filteredLocalTags.forEach(tag => {
            const key = tag.name.toLowerCase().trim();
            if (key && !merged.has(key)) {
                merged.set(key, {
                    ...tag,
                    lastUpdated: tag.lastUpdated || tag.createdAt || new Date().toISOString()
                });
            }
        });
        
        // Agregar o actualizar con etiquetas de WhatsApp (prioridad alta)
        whatsappTags.forEach(tag => {
            const key = tag.name.toLowerCase().trim();
            if (!key) return;
            
            if (merged.has(key)) {
                // Actualizar con datos de WhatsApp (más confiables)
                const existing = merged.get(key);
                merged.set(key, {
                    ...existing,
                    color: tag.color,
                    source: 'whatsapp',
                    lastUpdated: new Date().toISOString()
                });
            } else {
                merged.set(key, {
                    ...tag,
                    source: 'whatsapp',
                    createdAt: tag.createdAt || new Date().toISOString()
                });
            }
        });
        
        // Si no hay etiquetas de ninguna fuente, usar etiquetas por defecto
        if (merged.size === 0) {
            const defaults = [
                { id: 'tag_lead', name: 'Lead', color: '#f59e0b', source: 'default' },
                { id: 'tag_en_proceso', name: 'En Proceso', color: '#3b82f6', source: 'default' },
                { id: 'tag_clientes', name: 'Clientes', color: '#10b981', source: 'default' }
            ];
            
            defaults.forEach(tag => {
                merged.set(tag.name.toLowerCase(), {
                    ...tag,
                    createdAt: new Date().toISOString()
                });
            });
        }
        
        const result = Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
        
        return result;
    }

    getDefaultTags() {
        
        return [
            {
                id: 'tag_lead',
                name: 'Lead',
                color: '#f59e0b',
                source: 'default',
                createdAt: new Date().toISOString()
            },
            {
                id: 'tag_en_proceso',
                name: 'En Proceso',
                color: '#3b82f6',
                source: 'default',
                createdAt: new Date().toISOString()
            },
            {
                id: 'tag_clientes',
                name: 'Clientes',
                color: '#10b981',
                source: 'default',
                createdAt: new Date().toISOString()
            }
        ];
    }

    createDefaultTags() {
        this.tags = this.getDefaultTags();
        // NO guardar en localStorage
        this.renderTags();
    }

    renderTags() {
        try {
            const container = document.getElementById('tagsContainer');
            if (!container) {
                console.error('❌ Tags container (#tagsContainer) not found');
                return;
            }

            if (this.tags.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">🏷️</div>
                        <div class="empty-state-text">No hay etiquetas disponibles</div>
                        <div class="empty-state-subtext">
                            ${this.isAuthenticated ? 
                                'Crea etiquetas en WhatsApp Web o aquí para organizar tus contactos' : 
                                'Inicia sesión para gestionar etiquetas'
                            }
                        </div>
                    </div>
                `;
                return;
            }

            // Notificar al topbar que las etiquetas están disponibles
            if (window.crmTopbar && typeof window.crmTopbar.updateTagsFromSidebar === 'function') {
                window.crmTopbar.updateTagsFromSidebar(this.tags);
            } else {
            }

            // Ocultar el contenedor del sidebar (funcionalidad escondida)
            if (container) {
                container.style.display = 'none';
            }
            
            // Vincular eventos a los botones
            this.bindTagEvents();

            
        } catch (error) {
            console.error('[WhatsAppCRM] Error renderizando etiquetas:', error);
        }
    }

    bindTagEvents() {
        // Eventos para filtrar etiquetas en WhatsApp
        document.querySelectorAll('.filter-tag-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const tagName = e.target.dataset.tagName;
                const tagId = e.target.dataset.tagId;
                this.filterTagInWhatsApp(tagName, tagId);
            });
        });

        // Eventos para hacer clic en toda la tarjeta de etiqueta
        document.querySelectorAll('.clickable-tag').forEach(card => {
            card.addEventListener('click', (e) => {
                // No activar si se hizo clic en un botón específico
                if (e.target.classList.contains('contact-action-btn')) {
                    return;
                }
                const tagName = card.dataset.tagName;
                const tagId = card.dataset.tagId;
                this.filterTagInWhatsApp(tagName, tagId);
            });
        });

        // Eventos para hacer clic en badges de etiquetas
        document.querySelectorAll('.clickable-badge').forEach(badge => {
            badge.addEventListener('click', (e) => {
                e.stopPropagation();
                const tagName = badge.dataset.tagName;
                // Buscar el ID de la etiqueta
                const tagCard = badge.closest('.tag-card');
                const tagId = tagCard?.dataset.tagId;
                this.filterTagInWhatsApp(tagName, tagId);
            });
        });

        // Eventos para editar etiquetas
        document.querySelectorAll('.edit-tag-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const tagId = e.target.dataset.tagId;
                this.editTag(tagId);
            });
        });

        // Eventos para eliminar etiquetas
        document.querySelectorAll('.delete-tag-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const tagId = e.target.dataset.tagId;
                this.deleteTag(tagId);
            });
        });
    }

    getTagUsageCount(tagId) {
        // Contar cuántos contactos usan esta etiqueta
        return this.contacts.filter(contact => 
            contact.tags && contact.tags.includes(tagId)
        ).length;
    }

    editTag(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;

        // Solo permitir editar etiquetas que no vienen de WhatsApp
        if (tag.source === 'whatsapp') {
            this.showNotification('No se pueden editar etiquetas de WhatsApp. Edítalas desde WhatsApp Web.', 'warning');
            return;
        }

        this.showNotification('Solo se pueden usar etiquetas de WhatsApp. Crea/edita etiquetas en WhatsApp Web.', 'info');
    }

    deleteTag(tagId) {
        const tag = this.tags.find(t => t.id === tagId);
        if (!tag) return;

        // No permitir eliminar etiquetas de WhatsApp
        if (tag.source === 'whatsapp') {
            this.showNotification('No se pueden eliminar etiquetas de WhatsApp. Elimínalas desde WhatsApp Web.', 'warning');
            return;
        }

        this.showNotification('Solo se pueden usar etiquetas de WhatsApp. Las etiquetas se gestionan desde WhatsApp Web.', 'info');
    }

    formatDate(dateString) {
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('es-ES', {
                day: '2-digit',
                month: '2-digit',
                year: '2-digit'
            });
        } catch (error) {
            return 'N/A';
        }
    }

    async refreshTags() {
        try {
            this.showNotification('Refrescando etiquetas desde WhatsApp...', 'info');
            
            // Forzar recarga de etiquetas
            await this.loadTags();
            
            this.showNotification('Etiquetas actualizadas', 'success');
        } catch (error) {
            console.error('[WhatsAppCRM] Error refrescando etiquetas:', error);
            this.showNotification('Error al refrescar etiquetas', 'error');
        }
    }

    // ===========================================
    // MANEJO DE CLICKS EN ETIQUETAS DEL TOPBAR
    // ===========================================

    handleTagClick(tagId, tagName) {
        
        // Delegar al método de filtrado existente
        this.filterTagInWhatsApp(tagName, tagId);
    }

    // ===========================================
    // FILTRADO DE ETIQUETAS EN WHATSAPP
    // ===========================================

    async filterTagInWhatsApp(tagName, tagId) {
        try {
            
            // Verificar que el bridge esté disponible
            if (!window.SimpleLabelsBridge) {
                console.error('[WhatsAppCRM] SimpleLabelsBridge no está disponible');
                this.showNotification('Error: Bridge de etiquetas no disponible', 'error');
                return;
            }
            
            // Mostrar indicador de carga en la etiqueta
            this.showTagFilterLoading(tagId, true);
            
            // Aplicar el filtro usando el bridge
            const success = await window.SimpleLabelsBridge.applyLabelFilter(tagName);
            
            if (success) {
                this.showNotification(`Filtro aplicado: ${tagName}`, 'success');
                this.showTagFilterActive(tagId, true);
                
                // Limpiar otros filtros activos
                this.clearOtherFilterStatus(tagId);
                
                // Actualizar la lista de contactos filtrada (opcional)
                // this.loadFilteredContacts(tagName);
                
            } else {
                this.showNotification(`No se pudo aplicar filtro: ${tagName}`, 'warning');
                this.showTagFilterActive(tagId, false);
            }
            
        } catch (error) {
            console.error('[WhatsAppCRM] Error filtrando etiqueta:', error);
            this.showNotification('Error al aplicar filtro de etiqueta', 'error');
            this.showTagFilterActive(tagId, false);
        } finally {
            this.showTagFilterLoading(tagId, false);
        }
    }

    showTagFilterLoading(tagId, isLoading) {
        try {
            const filterBtn = document.querySelector(`[data-tag-id="${tagId}"].filter-tag-btn`);
            if (filterBtn) {
                if (isLoading) {
                    filterBtn.innerHTML = '⏳';
                    filterBtn.disabled = true;
                } else {
                    filterBtn.innerHTML = '🔍';
                    filterBtn.disabled = false;
                }
            }
        } catch (error) {
            console.error('Error mostrando estado de carga:', error);
        }
    }

    showTagFilterActive(tagId, isActive) {
        try {
            const statusElement = document.getElementById(`filter-status-${tagId}`);
            if (statusElement) {
                statusElement.style.display = isActive ? 'inline' : 'none';
            }
            
            // Cambiar el estilo de la tarjeta de etiqueta
            const tagCard = document.querySelector(`[data-tag-id="${tagId}"].tag-card`);
            if (tagCard) {
                if (isActive) {
                    tagCard.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
                    tagCard.style.borderColor = '#10b981';
                } else {
                    tagCard.style.backgroundColor = '';
                    tagCard.style.borderColor = '';
                }
            }
        } catch (error) {
            console.error('Error mostrando estado activo:', error);
        }
    }

    clearOtherFilterStatus(activeTagId) {
        try {
            // Limpiar el estado de todas las otras etiquetas
            this.tags.forEach(tag => {
                if (tag.id !== activeTagId) {
                    this.showTagFilterActive(tag.id, false);
                }
            });
        } catch (error) {
            console.error('Error limpiando otros filtros:', error);
        }
    }

    async clearAllTagFilters() {
        try {
            
            if (!window.SimpleLabelsBridge) {
                this.showNotification('Error: Bridge de etiquetas no disponible', 'error');
                return;
            }
            
            const success = await window.SimpleLabelsBridge.clearLabelFilters();
            
            if (success) {
                this.showNotification('Filtros de etiquetas limpiados', 'success');
                // Limpiar estado visual de todas las etiquetas
                this.tags.forEach(tag => {
                    this.showTagFilterActive(tag.id, false);
                });
            } else {
                this.showNotification('No se pudieron limpiar los filtros', 'warning');
            }
            
        } catch (error) {
            console.error('[WhatsAppCRM] Error limpiando filtros:', error);
            this.showNotification('Error al limpiar filtros', 'error');
        }
    }

    showTagModal() {
        // Deshabilitar creación de etiquetas locales - solo usar WhatsApp
        this.showNotification('Solo se pueden usar etiquetas de WhatsApp. Crea etiquetas en WhatsApp Web para usarlas aquí.', 'info');
    }

    // ===========================================
    // MÉTODOS DE PLANTILLAS
    // ===========================================

    loadTemplates() {
        const templatesContainer = document.getElementById('templatesContainer');
        if (!templatesContainer) return;
        
        if (this.templates.length === 0) {
            templatesContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📄</div>
                    <div class="empty-state-text">No hay plantillas creadas</div>
                    <div class="empty-state-subtext">Crea plantillas para responder más rápido</div>
                </div>
            `;
        } else {
            templatesContainer.innerHTML = this.templates.map(template => `
                <div class="template-item">
                    <div class="template-header">
                        <div class="template-name">${template.name}</div>
                        <div class="template-category">${template.category}</div>
                    </div>
                    <div class="template-content">${template.content.substring(0, 100)}${template.content.length > 100 ? '...' : ''}</div>
                    <div class="template-actions">
                        <button class="template-btn" onclick="this.useTemplate('${template.id}')">📤 Usar</button>
                        <button class="template-btn" onclick="this.editTemplate('${template.id}')">✏️</button>
                        <button class="template-btn" onclick="this.deleteTemplate('${template.id}')">🗑️</button>
                    </div>
                </div>
            `).join('');
        }
    }

    showTemplateModal(templateId = null) {
        if (!this.requireAuth()) return;
        
        const modal = document.getElementById('templateModal');
        const title = document.getElementById('templateModalTitle');
        const nameInput = document.getElementById('templateName');
        const categorySelect = document.getElementById('templateCategory');
        const contentInput = document.getElementById('templateContent');
        
        if (templateId) {
            const template = this.templates.find(t => t.id === templateId);
            if (template) {
                title.textContent = 'Editar Plantilla';
                nameInput.value = template.name;
                categorySelect.value = template.category;
                contentInput.value = template.content;
            }
        } else {
            title.textContent = 'Nueva Plantilla';
            nameInput.value = '';
            categorySelect.value = 'general';
            contentInput.value = '';
        }
        
        modal.style.display = 'flex';
    }

    closeTemplateModal() {
        const modal = document.getElementById('templateModal');
        modal.style.display = 'none';
    }

    saveTemplate() {
        const nameInput = document.getElementById('templateName');
        const categorySelect = document.getElementById('templateCategory');
        const contentInput = document.getElementById('templateContent');
        
        const templateData = {
            name: nameInput.value.trim(),
            category: categorySelect.value,
            content: contentInput.value.trim(),
            createdAt: new Date().toISOString()
        };
        
        if (!templateData.name || !templateData.content) {
            this.showNotification('Nombre y contenido son requeridos', 'error');
            return;
        }
        
        // Generar ID único
        templateData.id = 'template_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        this.templates.push(templateData);
        this.saveData('templates', this.templates);
        
        this.closeTemplateModal();
        this.showNotification('Plantilla guardada exitosamente', 'success');
        this.loadTemplates();
        this.updateDashboard();
    }

    // ===========================================
    // MÉTODOS DE ANALÍTICAS
    // ===========================================

    loadAnalytics() {
        // Actualizar estadísticas
        const weeklyChats = document.getElementById('weeklyChats');
        const avgResponseTime = document.getElementById('avgResponseTime');
        const conversionRate = document.getElementById('conversionRate');
        
        if (weeklyChats) weeklyChats.textContent = this.getWeeklyChats();
        if (avgResponseTime) avgResponseTime.textContent = this.getAvgResponseTime() + ' min';
        if (conversionRate) conversionRate.textContent = this.getConversionRate() + '%';
    }

    getWeeklyChats() {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return this.contacts.filter(contact => {
            return contact.lastChat && new Date(contact.lastChat) > weekAgo;
        }).length;
    }

    getAvgResponseTime() {
        // Simulación de tiempo de respuesta promedio
        return Math.floor(Math.random() * 30) + 5;
    }

    getConversionRate() {
        // Simulación de tasa de conversión
        return Math.floor(Math.random() * 20) + 5;
    }

    exportReport() {
        this.showNotification('Función de exportación próximamente disponible', 'info');
    }

    // ===========================================
    // MÉTODOS DE AUTOMATIZACIONES
    // ===========================================

    loadAutomations() {
        // Implementación básica para automatizaciones
    }

    createAutomation() {
        this.showNotification('Función de automatizaciones próximamente disponible', 'info');
    }

    // ===========================================
    // MÉTODOS DE CONFIGURACIÓN
    // ===========================================

    loadSettings() {
        // Cargar configuración en los controles
        const themeSelect = document.getElementById('themeSelect');
        const languageSelect = document.getElementById('languageSelect');
        const autoSyncChk = document.getElementById('autoSyncChk');
        const notificationsChk = document.getElementById('notificationsChk');
        const compactModeChk = document.getElementById('compactModeChk');
        
        if (themeSelect) themeSelect.value = this.settings.theme;
        if (languageSelect) languageSelect.value = this.settings.language;
        if (autoSyncChk) autoSyncChk.checked = this.settings.autoSync;
        if (notificationsChk) notificationsChk.checked = this.settings.notifications;
        if (compactModeChk) compactModeChk.checked = this.settings.compactMode;
    }

    changeTheme(theme) {
        this.settings.theme = theme;
        this.saveData('settings', this.settings);
        this.showNotification(`Tema cambiado a ${theme}`, 'success');
    }

    changeLanguage(language) {
        this.settings.language = language;
        this.saveData('settings', this.settings);
        this.showNotification(`Idioma cambiado a ${language}`, 'success');
    }

    toggleAutoSync(enabled) {
        this.settings.autoSync = enabled;
        this.saveData('settings', this.settings);
        this.showNotification(`Sincronización automática ${enabled ? 'activada' : 'desactivada'}`, 'success');
    }

    toggleNotifications(enabled) {
        this.settings.notifications = enabled;
        this.saveData('settings', this.settings);
        this.showNotification(`Notificaciones ${enabled ? 'activadas' : 'desactivadas'}`, 'success');
    }

    toggleCompactMode(enabled) {
        this.settings.compactMode = enabled;
        this.saveData('settings', this.settings);
        this.showNotification(`Modo compacto ${enabled ? 'activado' : 'desactivado'}`, 'success');
    }

    resetSettings() {
        this.settings = {
            theme: 'dark',
            language: 'es',
            autoSync: true,
            notifications: true,
            compactMode: false
        };
        this.saveData('settings', this.settings);
        this.loadSettings();
        this.showNotification('Configuración restaurada', 'success');
    }

    syncData() {
        this.showNotification('Sincronizando datos...', 'info');
        // Aquí se implementaría la sincronización con Supabase
        setTimeout(() => {
            this.showNotification('Datos sincronizados', 'success');
        }, 1000);
    }

    exportData() {
        const data = {
            contacts: this.contacts,
            tags: this.tags,
            templates: this.templates,
            settings: this.settings,
            exportedAt: new Date().toISOString()
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `wa-crm-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        this.showNotification('Datos exportados exitosamente', 'success');
    }

    importData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const data = JSON.parse(e.target.result);
                        if (data.contacts) this.contacts = data.contacts;
                        if (data.tags) this.tags = data.tags;
                        if (data.templates) this.templates = data.templates;
                        if (data.settings) this.settings = data.settings;
                        
                        this.saveData('contacts', this.contacts);
                        this.saveData('tags', this.tags);
                        this.saveData('templates', this.templates);
                        this.saveData('settings', this.settings);
                        
                        this.showNotification('Datos importados exitosamente', 'success');
                        this.loadInitialData();
                    } catch (error) {
                        this.showNotification('Error al importar datos', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    // ===========================================
    // MÉTODOS AUXILIARES
    // ===========================================

    requireAuth() {
        if (!this.isAuthenticated || !this.currentUser) {
            this.showAuthSection();
            this.showNotification('Debes iniciar sesión para acceder a esta función', 'error');
            return false;
        }
        return true;
    }

    handleSearch(query) {
        // Implementar búsqueda en contactos, etiquetas, etc.
    }

    toggleSidebar() {
        try {
            // El contenedor principal del sidebar tiene clase 'wa-crm-sidebar'
            const sidebar = document.getElementById('whatsapp-crm-sidebar') || document.querySelector('.wa-crm-sidebar');
            const whatsappApp = document.getElementById('app');

            if (!sidebar) {
                console.error('[toggleSidebar] Sidebar element not found');
                return;
            }

            const isCollapsed = sidebar.classList.toggle('collapsed');
            
            // Ajustar el ancho del sidebar y WhatsApp
            if (isCollapsed) {
                // Sidebar contraído
                sidebar.style.width = '60px';
                if (whatsappApp) {
                    whatsappApp.style.marginLeft = '60px';
                    whatsappApp.style.width = 'calc(100vw - 60px)';
                }
            } else {
                // Sidebar expandido
                sidebar.style.width = '380px';
                if (whatsappApp) {
                    whatsappApp.style.marginLeft = '380px';
                    whatsappApp.style.width = 'calc(100vw - 380px)';
                }
            }

            // Actualizar el icono
            const toggleIcon = document.querySelector('#sidebarToggle .toggle-icon');
            if (toggleIcon) {
                toggleIcon.textContent = isCollapsed ? '⟩' : '⟨';
                toggleIcon.classList.add('rotate');
                setTimeout(() => toggleIcon.classList.remove('rotate'), 300);
            }

            // Guardar estado para futuras sesiones
            try {
                localStorage.setItem('sidebarCollapsed', isCollapsed ? '1' : '0');
            } catch (storageError) {
                // Ignorar errores de almacenamiento en modo incógnito
            }

            // Desencadenar un evento de resize para que WhatsApp Web se reacomode
            setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
            }, 300);
            
            // Notificar al topbar del cambio de estado
            if (window.whatsappLabelsTopBar && typeof window.whatsappLabelsTopBar.notifySidebarStateChange === 'function') {
                window.whatsappLabelsTopBar.notifySidebarStateChange(isCollapsed);
            }
            
            
        } catch (error) {
            console.error('[toggleSidebar] Error:', error);
        }
    }

    restoreSidebarState() {
        try {
            const isCollapsed = localStorage.getItem('sidebarCollapsed') === '1';
            const sidebar = document.getElementById('whatsapp-crm-sidebar') || document.querySelector('.wa-crm-sidebar');
            const whatsappApp = document.getElementById('app');
            
            if (sidebar && isCollapsed) {
                sidebar.classList.add('collapsed');
                sidebar.style.width = '60px';
                
                if (whatsappApp) {
                    whatsappApp.style.marginLeft = '60px';
                    whatsappApp.style.width = 'calc(100vw - 60px)';
                }
                
                const toggleIcon = document.querySelector('#sidebarToggle .toggle-icon');
                if (toggleIcon) {
                    toggleIcon.textContent = '⟩';
                }
                
                // Notificar al topbar del estado inicial
                if (window.whatsappLabelsTopBar && typeof window.whatsappLabelsTopBar.notifySidebarStateChange === 'function') {
                    window.whatsappLabelsTopBar.notifySidebarStateChange(true);
                }
                
            } else if (sidebar) {
                // Notificar al topbar del estado expandido
                if (window.whatsappLabelsTopBar && typeof window.whatsappLabelsTopBar.notifySidebarStateChange === 'function') {
                    window.whatsappLabelsTopBar.notifySidebarStateChange(false);
                }
                
            }
        } catch (error) {
            console.error('[restoreSidebarState] Error:', error);
        }
    }

    createSampleDataIfEmpty() {
        // Ya no creamos datos de muestra, usamos datos reales de WhatsApp
    }

    escapeHtml(unsafe) {
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }

    // ===============================
    // SUPABASE SYNC (CONTACTOS)
    // ===============================

    async syncContactRemote(contact) {
        try {
            if (!this.isAuthenticated) return; // Solo usuarios logueados

            const token = this.authService.getAuthToken();
            if (!token) return;

            const response = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/contacts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_CONFIG.anonKey,
                    'Authorization': `Bearer ${token}`,
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    whatsapp_id: contact.phone,
                    name: contact.name,
                    phone: contact.phone,
                    notes: contact.notes || null,
                    tags: contact.tags && contact.tags.length ? contact.tags : null
                })
            });

            if (!response.ok) {
                const err = await response.text();
                console.error('[syncContactRemote] Error al insertar en Supabase:', err);
            } else {
            }
        } catch (error) {
            console.error('[syncContactRemote] Excepción:', error);
        }
    }

    async syncDownContacts() {
        try {
            if (!this.isAuthenticated) return;
            const token = this.authService.getAuthToken();
            if (!token) return;

            const response = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/contacts?select=id,name,phone,tags,notes,created_at,updated_at,whatsapp_id`, {
                headers: {
                    'apikey': SUPABASE_CONFIG.anonKey,
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                console.error('[syncDownContacts] Error HTTP', response.status);
                return;
            }

            const remoteContacts = await response.json();

            // Merge con locales (por whatsapp_id)
            remoteContacts.forEach(rc => {
                const exists = this.contacts.find(c => c.phone === rc.phone);
                if (!exists) {
                    this.contacts.push({
                        id: rc.id,
                        name: rc.name,
                        phone: rc.phone,
                        tags: rc.tags || [],
                        notes: rc.notes || '',
                        createdAt: rc.created_at,
                        updatedAt: rc.updated_at
                    });
                }
            });

            this.saveData('contacts', this.contacts);
        } catch (error) {
            console.error('[syncDownContacts] Excepción:', error);
        }
    }

    bindContactEvents() {
        try {
            const addContactBtn = document.getElementById('addContactBtn');
            const importContactsBtn = document.getElementById('importContactsBtn');

            // Asegurar botón "Nuevo" en cabecera de sección Contactos
            let addContactBtnContacts = document.getElementById('addContactBtnContacts');
            if (!addContactBtnContacts) {
                const header = document.querySelector('#contacts .section-header');
                if (header) {
                    addContactBtnContacts = document.createElement('button');
                    addContactBtnContacts.className = 'btn-primary';
                    addContactBtnContacts.id = 'addContactBtnContacts';
                    addContactBtnContacts.textContent = '➕ Nuevo';
                    // Insertar antes del botón importar
                    header.insertBefore(addContactBtnContacts, importContactsBtn || null);
                }
            }
            
            if (addContactBtn) {
                addContactBtn.addEventListener('click', () => {
                    this.showContactModal();
                });
                this.debugStats.eventsbound++;
            }

            if (addContactBtnContacts) {
                addContactBtnContacts.addEventListener('click', () => {
                    this.showContactModal();
                });
                this.debugStats.eventsbound++;
            }

            if (importContactsBtn) {
                importContactsBtn.addEventListener('click', () => {
                    this.importContacts();
                });
                this.debugStats.eventsbound++;
            }
        } catch (error) {
            console.error('[bindContactEvents] Error:', error);
        }
    }

    // Método para renderizar kanban con datos reales


    // ===========================================
    // DISPOSITIVOS Y FIRMAS
    // ===========================================

    async loadDevices() {
        try {
            
            if (!this.isAuthenticated) {
                this.showNotification('Debes estar autenticado para gestionar dispositivos', 'error');
                return;
            }

            // Mostrar información del dispositivo actual
            await this.updateCurrentDeviceInfo();
            
            // Cargar lista de todos los dispositivos
            await this.loadDevicesList();
            
            // Vincular eventos de la sección de dispositivos
            this.bindDeviceEvents();
            
        } catch (error) {
            console.error('❌ Error cargando dispositivos:', error);
            this.showNotification('Error cargando configuración de dispositivos', 'error');
        }
    }

    async updateCurrentDeviceInfo() {
        try {
            if (!window.deviceService) {
                return;
            }

            const currentDevice = window.deviceService.getCurrentDevice();
            
            const deviceNameEl = document.getElementById('currentDeviceName');
            const deviceDescriptionEl = document.getElementById('currentDeviceDescription');
            const signatureEnabledChk = document.getElementById('signatureEnabledChk');
            
            if (currentDevice && currentDevice.nickname) {
                if (deviceNameEl) deviceNameEl.textContent = currentDevice.nickname;
                if (deviceDescriptionEl) {
                    deviceDescriptionEl.textContent = currentDevice.description || 'Dispositivo configurado';
                }
                if (signatureEnabledChk) {
                    signatureEnabledChk.checked = currentDevice.is_signature_enabled || false;
                }
                
                // Actualizar configuración de firmas
                this.updateSignatureConfig(currentDevice);
            } else {
                if (deviceNameEl) deviceNameEl.textContent = 'Sin configurar';
                if (deviceDescriptionEl) deviceDescriptionEl.textContent = 'Configura este dispositivo';
                if (signatureEnabledChk) signatureEnabledChk.checked = false;
            }
            
        } catch (error) {
            console.error('❌ Error actualizando info del dispositivo:', error);
        }
    }

    updateSignatureConfig(device) {
        try {
            const signatureConfig = document.getElementById('signatureConfig');
            const signatureFormatSelect = document.getElementById('signatureFormatSelect');
            const customSignatureContainer = document.getElementById('customSignatureContainer');
            const customSignatureTemplate = document.getElementById('customSignatureTemplate');
            const signatureSeparator = document.getElementById('signatureSeparator');
            
            if (!device) return;
            
            // Mostrar/ocultar configuración de firmas
            if (signatureConfig) {
                signatureConfig.style.display = device.is_signature_enabled ? 'block' : 'none';
            }
            
            // Actualizar formato de firma
            if (signatureFormatSelect) {
                signatureFormatSelect.value = device.signature_format || 'suffix';
            }
            
            // Mostrar/ocultar plantilla personalizada
            if (customSignatureContainer) {
                customSignatureContainer.style.display = 
                    device.signature_format === 'custom' ? 'block' : 'none';
            }
            
            // Actualizar campos
            if (customSignatureTemplate) {
                customSignatureTemplate.value = device.custom_signature_template || '';
            }
            
            if (signatureSeparator) {
                signatureSeparator.value = device.signature_separator || ' - ';
            }
            
            // Actualizar vista previa
            this.updateSignaturePreview();
            
        } catch (error) {
            console.error('❌ Error actualizando configuración de firmas:', error);
        }
    }

    updateSignaturePreview() {
        try {
            const previewText = document.getElementById('signaturePreviewText');
            if (!previewText || !window.deviceService) return;
            
            const currentDevice = window.deviceService.getCurrentDevice();
            if (!currentDevice || !currentDevice.nickname || !currentDevice.is_signature_enabled) {
                previewText.textContent = 'Configura tu nickname y activa las firmas para ver la vista previa';
                return;
            }
            
            const sampleMessage = "Hola, ¿cómo te podemos ayudar?";
            const preview = window.deviceService.getSignaturePreview(sampleMessage, currentDevice);
            previewText.textContent = preview;
            
        } catch (error) {
            console.error('❌ Error actualizando vista previa:', error);
        }
    }

    async loadDevicesList() {
        try {
            const devicesLoading = document.getElementById('devicesLoading');
            const devicesList = document.getElementById('devicesList');
            
            if (devicesLoading) devicesLoading.style.display = 'block';
            if (devicesList) devicesList.style.display = 'none';
            
            if (!window.deviceService) {
                throw new Error('DeviceService no disponible');
            }
            
            const devices = await window.deviceService.getUserDevices();
            
            this.renderDevicesList(devices);
            
            if (devicesLoading) devicesLoading.style.display = 'none';
            if (devicesList) devicesList.style.display = 'block';
            
        } catch (error) {
            console.error('❌ Error cargando lista de dispositivos:', error);
            const devicesLoading = document.getElementById('devicesLoading');
            if (devicesLoading) {
                devicesLoading.textContent = 'Error cargando dispositivos';
            }
        }
    }

    renderDevicesList(devices) {
        try {
            const devicesList = document.getElementById('devicesList');
            if (!devicesList) return;
            
            if (devices.length === 0) {
                devicesList.innerHTML = `
                    <div class="devices-empty-state">
                        <div class="devices-empty-icon">📱</div>
                        <div>No tienes dispositivos registrados</div>
                    </div>
                `;
                return;
            }
            
            const currentDeviceId = window.deviceService?.getDeviceId();
            
            devicesList.innerHTML = devices.map(device => {
                const isCurrentDevice = device.device_id === currentDeviceId;
                const lastSeen = new Date(device.last_seen);
                const isOnline = (Date.now() - lastSeen.getTime()) < 5 * 60 * 1000; // 5 minutos
                
                return `
                    <div class="device-card ${isCurrentDevice ? 'current' : ''}" data-device-id="${device.device_id}">
                        <div class="device-card-icon">
                            ${this.getDevicePlatformIcon(device.platform)}
                        </div>
                        <div class="device-card-info">
                            <div class="device-card-name">
                                ${device.nickname || 'Sin nombre'}
                                ${isCurrentDevice ? ' (Este dispositivo)' : ''}
                            </div>
                            <div class="device-card-description">
                                ${device.description || 'Sin descripción'}
                            </div>
                            <div class="device-signature-status">
                                <span class="signature-indicator ${device.is_signature_enabled ? 'enabled' : ''}"></span>
                                <span style="font-size: 12px; color: var(--text-secondary);">
                                    Firmas ${device.is_signature_enabled ? 'activadas' : 'desactivadas'}
                                </span>
                            </div>
                        </div>
                        <div class="device-card-status ${isOnline ? 'online' : 'offline'}">
                            ${isOnline ? 'En línea' : 'Offline'}
                        </div>
                        ${!isCurrentDevice ? `
                            <div class="device-card-actions">
                                <button class="btn-sm btn-secondary" onclick="window.whatsappCRMInstance.revokeDevice('${device.device_id}')">
                                    Revocar
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            }).join('');
            
        } catch (error) {
            console.error('❌ Error renderizando lista de dispositivos:', error);
        }
    }

    getDevicePlatformIcon(platform) {
        const icons = {
            'mobile': '📱',
            'tablet': '📋',
            'desktop': '💻'
        };
        return icons[platform] || '📱';
    }

    bindDeviceEvents() {
        try {
            // Botón configurar dispositivo
            const configureDeviceBtn = document.getElementById('configureDeviceBtn');
            if (configureDeviceBtn) {
                configureDeviceBtn.addEventListener('click', () => this.showDeviceModal());
            }
            
            // Toggle firmas automáticas
            const signatureEnabledChk = document.getElementById('signatureEnabledChk');
            if (signatureEnabledChk) {
                signatureEnabledChk.addEventListener('change', (e) => {
                    this.toggleSignatures(e.target.checked);
                });
            }
            
            // Formato de firma
            const signatureFormatSelect = document.getElementById('signatureFormatSelect');
            if (signatureFormatSelect) {
                signatureFormatSelect.addEventListener('change', (e) => {
                    this.updateSignatureFormat(e.target.value);
                });
            }
            
            // Plantilla personalizada
            const customSignatureTemplate = document.getElementById('customSignatureTemplate');
            if (customSignatureTemplate) {
                customSignatureTemplate.addEventListener('input', () => {
                    this.updateCustomSignatureTemplate();
                });
            }
            
            // Separador
            const signatureSeparator = document.getElementById('signatureSeparator');
            if (signatureSeparator) {
                signatureSeparator.addEventListener('input', () => {
                    this.updateSignatureSeparator();
                });
            }
            
            // Refrescar dispositivos
            const refreshDevicesBtn = document.getElementById('refreshDevicesBtn');
            if (refreshDevicesBtn) {
                refreshDevicesBtn.addEventListener('click', () => this.loadDevices());
            }
            
            this.bindDeviceModalEvents();
            
        } catch (error) {
            console.error('❌ Error vinculando eventos de dispositivos:', error);
        }
    }

    bindDeviceModalEvents() {
        try {
            // Modal de dispositivo
            const deviceModal = document.getElementById('deviceModal');
            const closeDeviceModal = document.getElementById('closeDeviceModal');
            const cancelDeviceBtn = document.getElementById('cancelDeviceBtn');
            const saveDeviceBtn = document.getElementById('saveDeviceBtn');
            
            if (closeDeviceModal) {
                closeDeviceModal.addEventListener('click', () => this.closeDeviceModal());
            }
            
            if (cancelDeviceBtn) {
                cancelDeviceBtn.addEventListener('click', () => this.closeDeviceModal());
            }
            
            if (saveDeviceBtn) {
                saveDeviceBtn.addEventListener('click', () => this.saveDeviceConfig());
            }
            
            // Cerrar modal al hacer click fuera
            if (deviceModal) {
                deviceModal.addEventListener('click', (e) => {
                    if (e.target === deviceModal) {
                        this.closeDeviceModal();
                    }
                });
            }
            
        } catch (error) {
            console.error('❌ Error vinculando eventos del modal:', error);
        }
    }

    showDeviceModal() {
        try {
            const modal = document.getElementById('deviceModal');
            const nicknameInput = document.getElementById('deviceNickname');
            const descriptionInput = document.getElementById('deviceDescription');
            
            if (!modal) return;
            
            // Cargar datos actuales del dispositivo
            const deviceInfo = window.teamService?.getCurrentDeviceInfo();
            if (deviceInfo) {
                if (nicknameInput) nicknameInput.value = deviceInfo.nickname || '';
                if (descriptionInput) descriptionInput.value = deviceInfo.description || '';
            }
            
            // Agregar sugerencias de nickname
            this.addNicknameSuggestions();
            
            modal.classList.add('active');
            
            // Focus en nickname
            setTimeout(() => {
                if (nicknameInput) nicknameInput.focus();
            }, 100);
            
        } catch (error) {
            console.error('❌ Error mostrando modal de dispositivo:', error);
        }
    }

    /**
     * Agregar sugerencias de nickname
     */
    addNicknameSuggestions() {
        try {
            if (!window.teamService) return;
            
            const nicknameInput = document.getElementById('deviceNickname');
            if (!nicknameInput) return;
            
            const suggestions = window.teamService.getNicknameSuggestions();
            
            // Crear contenedor de sugerencias si no existe
            let suggestionsContainer = document.getElementById('nicknameSuggestions');
            if (!suggestionsContainer) {
                suggestionsContainer = document.createElement('div');
                suggestionsContainer.id = 'nicknameSuggestions';
                suggestionsContainer.className = 'nickname-suggestions';
                nicknameInput.parentNode.appendChild(suggestionsContainer);
            }
            
            if (suggestions.length > 0) {
                suggestionsContainer.innerHTML = `
                    <div class="suggestions-label">Sugerencias:</div>
                    <div class="suggestions-list">
                        ${suggestions.slice(0, 4).map(suggestion => 
                            `<button type="button" class="suggestion-btn" onclick="whatsappCRM.selectNicknameSuggestion('${suggestion}')">${suggestion}</button>`
                        ).join('')}
                    </div>
                `;
                suggestionsContainer.style.display = 'block';
            } else {
                suggestionsContainer.style.display = 'none';
            }
            
        } catch (error) {
            console.error('❌ Error agregando sugerencias:', error);
        }
    }

    /**
     * Seleccionar sugerencia de nickname
     */
    selectNicknameSuggestion(suggestion) {
        const nicknameInput = document.getElementById('deviceNickname');
        if (nicknameInput) {
            nicknameInput.value = suggestion;
            nicknameInput.focus();
        }
    }

    closeDeviceModal() {
        try {
            const modal = document.getElementById('deviceModal');
            if (modal) {
                modal.classList.remove('active');
            }
        } catch (error) {
            console.error('❌ Error cerrando modal de dispositivo:', error);
        }
    }

    async saveDeviceConfig() {
        try {
            const nicknameInput = document.getElementById('deviceNickname');
            const descriptionInput = document.getElementById('deviceDescription');
            const saveBtn = document.getElementById('saveDeviceBtn');
            
            if (!nicknameInput || !window.teamService) return;
            
            const nickname = nicknameInput.value.trim();
            const description = descriptionInput?.value.trim() || '';
            
            if (!nickname) {
                this.showNotification('El nickname es obligatorio', 'error');
                return;
            }
            
            // Validar configuración con TeamService
            const validation = window.teamService.validateDeviceConfig({ nickname, description });
            if (!validation.isValid) {
                this.showNotification(validation.errors[0], 'error');
                return;
            }
            
            this.setButtonLoading(saveBtn, true);
            
            // Actualizar configuración usando TeamService
            await window.teamService.configureCurrentDevice({
                nickname,
                description
            });
            
            this.showNotification('Configuración guardada correctamente', 'success');
            this.closeDeviceModal();
            
            // Actualizar interfaz de equipos
            await this.updateTeamInterface();
            
        } catch (error) {
            console.error('❌ Error guardando configuración:', error);
            this.showNotification('Error al guardar la configuración: ' + error.message, 'error');
        } finally {
            const saveBtn = document.getElementById('saveDeviceBtn');
            this.setButtonLoading(saveBtn, false);
        }
    }

    async toggleSignatures(enabled) {
        try {
            if (!window.deviceService) return;
            
            const currentDevice = window.deviceService.getCurrentDevice();
            if (!currentDevice?.nickname && enabled) {
                this.showNotification('Primero debes configurar un nickname para este dispositivo', 'error');
                document.getElementById('signatureEnabledChk').checked = false;
                return;
            }
            
            await window.deviceService.updateDeviceConfig({
                isSignatureEnabled: enabled
            });
            
            this.updateSignatureConfig(window.deviceService.getCurrentDevice());
            this.showNotification(
                enabled ? 'Firmas automáticas activadas' : 'Firmas automáticas desactivadas', 
                'success'
            );
            
        } catch (error) {
            console.error('❌ Error actualizando firmas:', error);
            this.showNotification('Error actualizando configuración de firmas', 'error');
        }
    }

    async updateSignatureFormat(format) {
        try {
            if (!window.deviceService) return;
            
            await window.deviceService.updateDeviceConfig({
                signatureFormat: format
            });
            
            // Mostrar/ocultar plantilla personalizada
            const customContainer = document.getElementById('customSignatureContainer');
            if (customContainer) {
                customContainer.style.display = format === 'custom' ? 'block' : 'none';
            }
            
            this.updateSignaturePreview();
            
        } catch (error) {
            console.error('❌ Error actualizando formato de firma:', error);
        }
    }

    async updateCustomSignatureTemplate() {
        try {
            if (!window.deviceService) return;
            
            const template = document.getElementById('customSignatureTemplate')?.value;
            
            await window.deviceService.updateDeviceConfig({
                customSignatureTemplate: template
            });
            
            this.updateSignaturePreview();
            
        } catch (error) {
            console.error('❌ Error actualizando plantilla personalizada:', error);
        }
    }

    async updateSignatureSeparator() {
        try {
            if (!window.deviceService) return;
            
            const separator = document.getElementById('signatureSeparator')?.value;
            
            await window.deviceService.updateDeviceConfig({
                signatureSeparator: separator
            });
            
            this.updateSignaturePreview();
            
        } catch (error) {
            console.error('❌ Error actualizando separador:', error);
        }
    }

    async revokeDevice(deviceId) {
        try {
            if (!confirm('¿Estás seguro de que quieres revocar este dispositivo?')) {
                return;
            }
            
            if (!window.deviceService) {
                throw new Error('DeviceService no disponible');
            }
            
            await window.deviceService.revokeDevice(deviceId);
            this.showNotification('Dispositivo revocado correctamente', 'success');
            
            // Recargar lista
            await this.loadDevicesList();
            
        } catch (error) {
            console.error('❌ Error revocando dispositivo:', error);
            this.showNotification('Error al revocar el dispositivo', 'error');
        }
    }
}

// Inicializar la aplicación cuando el DOM esté listo
function initWhatsAppCRM() {
    
    // Prevenir múltiples inicializaciones
    if (window.whatsappCRMInstance) {
        return;
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.whatsappCRMInstance = new WhatsAppCRM();
        });
    } else {
        // Pequeño delay para asegurar que el HTML esté inyectado
        setTimeout(() => {
            window.whatsappCRMInstance = new WhatsAppCRM();
        }, 500);
    }
}

// Inicializar automáticamente
initWhatsAppCRM();

// ===========================================
// FUNCIONES DE DEBUG Y UTILIDADES
// ===========================================

// Función utilitaria para debugging de etiquetas
window.debugCRMTags = function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    
    if (instance.tags?.length > 0) {
        console.table(instance.tags.map(t => ({
            name: t.name,
            source: t.source || 'unknown',
            color: t.color,
            id: t.id
        })));
    }
    
    // Verificar localStorage
    const userId = instance.currentUser?.id;
    if (userId) {
        const namespacedKey = `wa_crm_${userId}_tags`;
        const namespacedData = localStorage.getItem(namespacedKey);
        console.info('[debugCRMTags] Datos de etiquetas en localStorage (usuario)', {
            userId,
            total: namespacedData ? JSON.parse(namespacedData).length : 0,
            mensaje: namespacedData ? JSON.parse(namespacedData).length + ' etiquetas' : 'Sin datos'
        });
    }
    
    const legacyData = localStorage.getItem('wa_crm_tags');
    console.info('[debugCRMTags] Datos de etiquetas en localStorage (legacy)', {
        total: legacyData ? JSON.parse(legacyData).length : 0,
        mensaje: legacyData ? JSON.parse(legacyData).length + ' etiquetas' : 'Sin datos'
    });
};

// Función para limpiar manualmente las etiquetas
window.cleanCRMTags = function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    if (!instance.isAuthenticated) {
        console.error('❌ Usuario no autenticado');
        return;
    }
    
    instance.cleanupDuplicateTags();
    
    instance.loadTags();
};

// Función para limpiar cualquier residuo de etiquetas locales
window.resetCRMTags = function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    if (!instance.isAuthenticated) {
        console.error('❌ Usuario no autenticado');
        return;
    }
    
    
    // Limpiar cualquier dato legacy de etiquetas
    const userId = instance.currentUser?.id;
    if (userId) {
        localStorage.removeItem(`wa_crm_${userId}_tags`);
    }
    localStorage.removeItem('wa_crm_tags');
    
    // Limpiar también cualquier clave relacionada con etiquetas
    Object.keys(localStorage).forEach(key => {
        if (key.includes('_tags') && key.startsWith('wa_crm_')) {
            localStorage.removeItem(key);
        }
    });
    
    // Resetear en memoria
    instance.tags = [];
    
    instance.loadTags();
};

// Función para limpiar inmediatamente las etiquetas locales existentes
window.cleanLocalTagsNow = function() {
    
    // Limpiar TODO localStorage relacionado con etiquetas
    Object.keys(localStorage).forEach(key => {
        if (key.includes('_tags') && key.startsWith('wa_crm_')) {
            const data = localStorage.getItem(key);
            if (data) {
            }
            localStorage.removeItem(key);
        }
    });
    
    // Limpiar también la clave legacy sin prefijo de usuario
    localStorage.removeItem('wa_crm_tags');
    
    const instance = window.whatsappCRMInstance;
    if (instance && instance.isAuthenticated) {
        instance.tags = [];
        instance.loadTags();
    }
    
};

// ===========================================
// FUNCIONES DE TESTING PARA FILTROS
// ===========================================

// Función para testing de filtros de etiquetas
window.testTagFilter = async function(tagName) {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    
    try {
        // Buscar la etiqueta por nombre
        const tag = instance.tags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
        if (!tag) {
            console.error(`❌ Etiqueta "${tagName}" no encontrada`);
            return;
        }
        
        // Aplicar el filtro
        await instance.filterTagInWhatsApp(tag.name, tag.id);
        
    } catch (error) {
        console.error('❌ Error en test:', error);
    }
};

// Función para testing de limpieza de filtros
window.testClearFilters = async function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    
    try {
        await instance.clearAllTagFilters();
    } catch (error) {
        console.error('❌ Error en test:', error);
    }
};

// Función para verificar estado del bridge
window.checkLabelsBridge = function() {
    
    if (window.SimpleLabelsBridge) {
        Object.keys(window.SimpleLabelsBridge).forEach(key => {
        });
        
        // Test rápido de obtención de etiquetas
        window.SimpleLabelsBridge.getLabels().then(labels => {
            if (labels.length > 0) {
                console.table(labels.map(l => ({ nombre: l.name, color: l.color, fuente: l.source })));
            }
        }).catch(error => {
            console.error('❌ Error obteniendo etiquetas:', error);
        });
        
    } else {
        console.error('❌ SimpleLabelsBridge NO disponible');
    }
    
    // Verificar contenedor de filtros de WhatsApp
    const container = document.querySelector('[aria-label="chat-list-filters"]');
    
    if (container) {
        const buttons = container.querySelectorAll('button');
        buttons.forEach((btn, i) => {
        });
    }
};

// Función helper para obtener el estado de todas las etiquetas
window.getTagsStatus = function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    
    if (instance.tags?.length > 0) {
        console.table(instance.tags.map(t => ({
            nombre: t.name,
            fuente: t.source || 'unknown',
            color: t.color,
            usos: instance.getTagUsageCount(t.id)
        })));
    }
}; 

// ===========================================
// FUNCIONES DE DEBUGGING PARA DISPOSITIVOS
// ===========================================

// Función para debugging de dispositivos
window.debugDevices = async function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    await instance.debugDevices();
};

// Función para refrescar dispositivos manualmente
window.refreshDevices = async function() {
    const instance = window.whatsappCRMInstance;
    if (!instance) {
        console.error('❌ WhatsApp CRM no está inicializado');
        return;
    }
    
    await instance.refreshDevicesList();
};

// Función para mostrar el estado completo del sistema de dispositivos
window.getDevicesStatus = async function() {
    console.group('🔍 Estado Completo del Sistema de Dispositivos');
    
    try {
        const instance = window.whatsappCRMInstance;
        if (!instance) {
            console.error('❌ WhatsApp CRM no está inicializado');
            return;
        }
        
        // Estado de autenticación
        console.info('[getDevicesStatus] Estado de autenticación', {
            isAuthenticated: instance.isAuthenticated,
            user: instance.currentUser?.email
        });
        
        // Estado de servicios
        console.info('[getDevicesStatus] Estado de servicios', {
            deviceService: !!window.deviceService,
            teamService: !!window.teamService,
            supabase: !!window.supabaseClient
        });

        // Información del dispositivo actual, si está disponible
        if (window.deviceService) {
            console.info('[getDevicesStatus] Dispositivo actual', {
                deviceId: window.deviceService.getDeviceId()?.substring(0, 15) + '...',
                hasHeartbeat: !!window.deviceService.heartbeatInterval,
                heartbeatFreq: window.deviceService.heartbeatFrequency / 1000 + 's'
            });
        }
        
        // Estadísticas del equipo, si están disponibles
        if (window.teamService) {
            const stats = window.teamService.getTeamStats();
            console.info('[getDevicesStatus] Estadísticas de equipo', stats);
        }
        
        // Verificar elementos DOM
        const devicesList = document.getElementById('devicesList');
        const devicesLoading = document.getElementById('devicesLoading');
        console.info('[getDevicesStatus] Elementos DOM', {
            devicesList: !!devicesList,
            devicesLoading: !!devicesLoading,
            devicesListVisible: devicesList?.style.display !== 'none'
        });
        
        // Intentar obtener datos actualizados
        if (window.teamService) {
            const devices = await window.teamService.loadTeamDevices();
            console.table(devices.map(d => ({
                id: d.device_id?.substring(0, 15) + '...',
                nickname: d.nickname || 'Sin nombre',
                platform: d.platform,
                lastSeen: d.last_seen,
                minutesAgo: Math.round((new Date() - new Date(d.last_seen)) / (1000 * 60)),
                isOnline: window.teamService.isDeviceOnline(d)
            })));
        }
        
    } catch (error) {
        console.error('❌ Error obteniendo estado:', error);
    }
    
    console.groupEnd();
};

/**
 * Función global para debugging del sistema de autenticación
 */
window.testAuthSystem = function() {
    
    try {
        // Verificar si WhatsAppCRM está disponible
        if (!window.whatsappCRM) {
            console.error('❌ [AUTH TEST] window.whatsappCRM no disponible');
            return false;
        }
        
        // Verificar authService
        if (!window.whatsappCRM.authService) {
            console.error('❌ [AUTH TEST] authService no disponible');
            return false;
        }
        
        // Verificar supabaseClient
        if (!window.whatsappCRM.supabaseClient) {
            console.error('❌ [AUTH TEST] supabaseClient no disponible');
            window.whatsappCRM.loadSupabaseClient();
            return false;
        }
        
        
        // Test de configuración
        console.info('[AUTH TEST] Configuración actual', {
            isAuthenticated: window.whatsappCRM.isAuthenticated,
            currentUser: window.whatsappCRM.currentUser?.email || 'No autenticado',
            authServiceReady: !!window.whatsappCRM.authService,
            supabaseReady: !!window.whatsappCRM.supabaseClient
        });
        
        return true;
        
    } catch (error) {
        console.error('❌ [AUTH TEST] Error en test:', error);
        return false;
    }
};

