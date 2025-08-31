/**
 * Subscription Service - Gestión de suscripciones y planes
 * Maneja la verificación de permisos basados en el plan del usuario
 */

class SubscriptionService {
  constructor() {
    this.supabase = null;
    this.currentUser = null;
    this.userProfile = null;
    this.subscriptionPlan = null;
    this.features = {};
    this.limits = {};
  }

  /**
   * Inicializar servicio de suscripciones
   */
  async init(supabaseClient, user) {
    try {
      this.supabase = supabaseClient;
      this.currentUser = user;
      
      if (user) {
        await this.loadUserProfile();
        await this.loadSubscriptionPlan();
      }
      
      return true;
    } catch (error) {
      console.error('[SubscriptionService] ❌ Error en inicialización:', error);
      return false;
    }
  }

  /**
   * Cargar perfil del usuario
   */
  async loadUserProfile() {
    try {
      const { data, error } = await this.supabase
        .from('user_profiles')
        .select('*')
        .eq('id', this.currentUser.id)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        throw error;
      }

      this.userProfile = data;
      return data;
    } catch (error) {
      console.error('[SubscriptionService] Error cargando perfil:', error);
      throw error;
    }
  }

  /**
   * Cargar plan de suscripción
   */
  async loadSubscriptionPlan() {
    try {
      if (!this.userProfile?.plan_id) {
        // Asignar plan gratuito por defecto
        await this.assignFreePlan();
      }

      const { data, error } = await this.supabase
        .from('subscription_plans')
        .select('*')
        .eq('id', this.userProfile.plan_id)
        .single();

      if (error) throw error;

      this.subscriptionPlan = data;
      this.features = data.features || {};
      this.limits = data.limits || {};

      return data;
    } catch (error) {
      console.error('[SubscriptionService] Error cargando plan:', error);
      // Fallback al plan gratuito
      await this.assignFreePlan();
    }
  }

  /**
   * Asignar plan gratuito por defecto
   */
  async assignFreePlan() {
    try {
      // Obtener plan gratuito
      const { data: freePlan, error: planError } = await this.supabase
        .from('subscription_plans')
        .select('*')
        .eq('name', 'free')
        .single();

      if (planError) throw planError;

      // Crear o actualizar perfil de usuario
      const profileData = {
        id: this.currentUser.id,
        email: this.currentUser.email,
        name: this.currentUser.user_metadata?.name || this.currentUser.email.split('@')[0],
        plan_id: freePlan.id,
        subscription_status: 'active',
        subscription_start_date: new Date().toISOString(),
        is_verified: false
      };

      const { data, error } = await this.supabase
        .from('user_profiles')
        .upsert(profileData)
        .select()
        .single();

      if (error) throw error;

      this.userProfile = data;
      this.subscriptionPlan = freePlan;
      this.features = freePlan.features || {};
      this.limits = freePlan.limits || {};

      return data;
    } catch (error) {
      console.error('[SubscriptionService] Error asignando plan gratuito:', error);
      throw error;
    }
  }

  /**
   * Verificar si una funcionalidad está disponible
   * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
   */
  hasFeature(featureName) {
    // TEMPORAL: Permitir todas las funcionalidades para desarrollo
    return true;
    
    /* Código original comentado para desarrollo:
    return this.features[featureName] === true;
    */
  }

  /**
   * Verificar si el usuario puede acceder a una funcionalidad
   * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
   */
  canAccess(featureName) {
    // TEMPORAL: Permitir acceso a todas las funcionalidades para desarrollo
    return true;
    
    /* Código original comentado para desarrollo:
    if (!this.subscriptionPlan) {
      return featureName === 'tags'; // Solo tags para usuarios sin plan
    }

    const isPlanActive = this.userProfile?.subscription_status === 'active' || 
                        this.userProfile?.subscription_status === 'trial';
    const hasFeature = this.hasFeature(featureName);

    return isPlanActive && hasFeature;
    */
  }

  /**
   * Verificar si el usuario ha alcanzado un límite
   * TEMPORAL: Deshabilitado para desarrollo - siempre permite
   */
  async checkLimit(limitName, currentUsage) {
    // TEMPORAL: Permitir uso ilimitado para desarrollo
    return { allowed: true, unlimited: true };
    
    /* Código original comentado para desarrollo:
    const limit = this.limits[limitName];
    
    if (limit === -1) return { allowed: true, unlimited: true };
    if (limit === undefined) return { allowed: true, noLimit: true };
    
    return {
      allowed: currentUsage < limit,
      current: currentUsage,
      limit: limit,
      remaining: Math.max(0, limit - currentUsage)
    };
    */
  }

  /**
   * Obtener límites del plan actual
   */
  getLimits() {
    return {
      ...this.limits,
      planName: this.subscriptionPlan?.display_name || 'Desconocido'
    };
  }

  /**
   * Verificar si es plan premium
   * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
   */
  isPremium() {
    // TEMPORAL: Simular plan premium para desarrollo
    return true;
    
    /* Código original comentado para desarrollo:
    return this.subscriptionPlan?.name !== 'free';
    */
  }

  /**
   * Verificar si es plan gratuito
   */
  isFree() {
    return this.subscriptionPlan?.name === 'free';
  }

  /**
   * Verificar si está en trial
   */
  isTrial() {
    return this.userProfile?.subscription_status === 'trial' || 
           this.subscriptionPlan?.features?.is_trial === true;
  }

  /**
   * Obtener días restantes de trial
   */
  getTrialDaysRemaining() {
    if (!this.isTrial() || !this.userProfile?.trial_end_date) return 0;
    
    const now = new Date();
    const trialEnd = new Date(this.userProfile.trial_end_date);
    const diffTime = trialEnd - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return Math.max(0, diffDays);
  }

  /**
   * Verificar si puede iniciar trial premium
   */
  async canStartTrial() {
    try {
      // Verificar si ya tuvo trial
      const { data, error } = await this.supabase
        .rpc('check_trial_expiration')
        .eq('user_id', this.currentUser.id);
        
      if (error) throw error;
      
      return data.length === 0; // No ha tenido trial si no hay registros
    } catch (error) {
      console.error('[SubscriptionService] Error verificando trial:', error);
      return false;
    }
  }

  /**
   * Iniciar trial premium
   */
  async startPremiumTrial() {
    try {
      const { data, error } = await this.supabase
        .rpc('start_premium_trial', { p_user_id: this.currentUser.id });
        
      if (error) throw error;
      
      await this.loadUserProfile();
      await this.loadSubscriptionPlan();
      
      return data;
    } catch (error) {
      console.error('[SubscriptionService] Error iniciando trial:', error);
      throw error;
    }
  }

  /**
   * Obtener nombre del plan actual
   */
  getCurrentPlanName() {
    return this.subscriptionPlan?.display_name || 'Plan Gratuito';
  }

  /**
   * Obtener información del plan actual
   */
  getCurrentPlan() {
    return {
      name: this.subscriptionPlan?.name || 'free',
      displayName: this.subscriptionPlan?.display_name || 'Plan Gratuito',
      features: this.features,
      limits: this.limits,
      status: this.userProfile?.subscription_status || 'inactive',
      isPremium: this.isPremium(),
      isFree: this.isFree(),
      isTrial: this.isTrial(),
      trialDaysRemaining: this.getTrialDaysRemaining()
    };
  }

  /**
   * Mostrar modal de upgrade para funcionalidades premium
   */
  showUpgradeModal(featureName) {
    const featureNames = {
      kanban: 'Kanban',
      automations: 'Automatizaciones',
      analytics: 'Analíticas Avanzadas',
      integrations: 'Integraciones',
      team_collaboration: 'Colaboración en Equipo',
      api_access: 'Acceso API'
    };

    const modal = document.createElement('div');
    modal.className = 'modal subscription-modal';
    
    // Contenido diferente si puede hacer trial
    const canTrial = this.isFree() && !this.isTrial();
    
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h3>🚀 Funcionalidad Premium</h3>
          <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
        </div>
        <div class="modal-body">
          <div class="upgrade-content">
            <div class="feature-icon">💎</div>
            <h4>Acceso a ${featureNames[featureName] || featureName}</h4>
            <p>Esta funcionalidad está disponible solo para usuarios Premium.</p>
            ${canTrial ? `
              <div class="trial-offer">
                <h5>🎉 ¡Pruébalo GRATIS por 14 días!</h5>
                <p>Inicia tu trial premium sin costo y accede a todas las funcionalidades.</p>
              </div>
            ` : ''}
            <div class="plan-benefits">
              <h5>Con el Plan Premium obtienes:</h5>
              <ul>
                <li>✅ Kanban para gestión de contactos</li>
                <li>✅ Automatizaciones avanzadas</li>
                <li>✅ Analíticas detalladas</li>
                <li>✅ Integraciones con CRM</li>
                <li>✅ Colaboración en equipo</li>
                <li>✅ Soporte prioritario</li>
              </ul>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          ${canTrial ? `
            <button class="btn-trial">
              🎯 Iniciar Trial Gratis (14 días)
            </button>
            <button class="btn-primary">
              💎 Premium - $19.99/mes
            </button>
          ` : `
            <button class="btn-secondary" onclick="this.closest('.modal').remove()">
              Continuar con Plan Gratis
            </button>
            <button class="btn-primary">
              Actualizar a Premium - $19.99/mes
            </button>
          `}
        </div>
      </div>
    `;

    // Agregar estilos del modal
    this.addModalStyles();

    // Agregar métodos a los botones
    const btnTrial = modal.querySelector('.btn-trial');
    if (btnTrial) {
      btnTrial.onclick = async () => {
        try {
          await this.startPremiumTrial();
          modal.remove();
          this.showTrialSuccessMessage();
        } catch (error) {
          alert('Error iniciando trial: ' + error.message);
        }
      };
    }

    const btnPrimary = modal.querySelector('.btn-primary');
    if (btnPrimary) {
      btnPrimary.onclick = () => {
        this.initiatePlanUpgrade();
        modal.remove();
      };
    }

    document.body.appendChild(modal);
    setTimeout(() => modal.classList.add('active'), 10);
  }

  /**
   * Agregar estilos del modal
   */
  addModalStyles() {
    if (document.querySelector('#subscription-modal-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'subscription-modal-styles';
    styles.textContent = `
      .subscription-modal .modal-content {
        max-width: 500px;
      }
      .upgrade-content {
        text-align: center;
        padding: 20px 0;
      }
      .feature-icon {
        font-size: 48px;
        margin-bottom: 16px;
      }
      .trial-offer {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 16px;
        border-radius: 8px;
        margin: 16px 0;
      }
      .plan-benefits {
        text-align: left;
        margin-top: 24px;
        padding: 16px;
        background: var(--surface-color);
        border-radius: 8px;
      }
      .plan-benefits ul {
        margin: 12px 0 0 0;
        padding-left: 0;
        list-style: none;
      }
      .plan-benefits li {
        padding: 4px 0;
        color: var(--text-secondary);
      }
      .btn-trial {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        padding: 12px 24px;
        border-radius: 6px;
        cursor: pointer;
        margin-right: 12px;
      }
      .btn-trial:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
      }
    `;
    document.head.appendChild(styles);
  }

  /**
   * Mostrar mensaje de éxito del trial
   */
  showTrialSuccessMessage() {
    const message = document.createElement('div');
    message.className = 'trial-success-message';
    message.innerHTML = `
      <div class="success-content">
        <div class="success-icon">🎉</div>
        <h4>¡Trial Premium Activado!</h4>
        <p>Tienes 14 días para probar todas las funcionalidades premium.</p>
        <p>Días restantes: <strong>${this.getTrialDaysRemaining()}</strong></p>
      </div>
    `;

    message.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4CAF50;
      color: white;
      padding: 20px;
      border-radius: 8px;
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      text-align: center;
    `;

    document.body.appendChild(message);
    
    setTimeout(() => {
      message.style.opacity = '0';
      message.style.transform = 'translateX(100%)';
      setTimeout(() => message.remove(), 300);
    }, 4000);
  }

  /**
   * Iniciar proceso de actualización de plan
   */
  initiatePlanUpgrade() {
    alert('Funcionalidad de pago en desarrollo. Contacta a soporte para actualizar tu plan.');
  }

  /**
   * Verificar estado de suscripción
   */
  async checkSubscriptionStatus() {
    try {
      await this.loadUserProfile();
      
      const now = new Date();
      const endDate = this.userProfile?.subscription_end_date ? 
                     new Date(this.userProfile.subscription_end_date) : null;

      if (endDate && now > endDate) {
        await this.downgradeToPlan('free');
        return 'expired';
      }

      return this.userProfile?.subscription_status || 'inactive';
    } catch (error) {
      console.error('[SubscriptionService] Error verificando estado:', error);
      return 'error';
    }
  }

  /**
   * Degradar a un plan específico
   */
  async downgradeToPlan(planName) {
    try {
      const { data: plan, error: planError } = await this.supabase
        .from('subscription_plans')
        .select('*')
        .eq('name', planName)
        .single();

      if (planError) throw planError;

      const { data, error } = await this.supabase
        .from('user_profiles')
        .update({
          plan_id: plan.id,
          subscription_status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', this.currentUser.id)
        .select()
        .single();

      if (error) throw error;

      this.userProfile = data;
      this.subscriptionPlan = plan;
      this.features = plan.features || {};
      this.limits = plan.limits || {};

      return data;
    } catch (error) {
      console.error('[SubscriptionService] Error degradando plan:', error);
      throw error;
    }
  }

  /**
   * Obtener uso actual del usuario
   */
  async getCurrentUsage() {
    try {
      const [tagsCount, templatesCount, contactsCount] = await Promise.all([
        this.supabase.from('tags').select('id', { count: 'exact' }).eq('user_id', this.currentUser.id),
        this.supabase.from('templates').select('id', { count: 'exact' }).eq('user_id', this.currentUser.id),
        this.supabase.from('contacts').select('id', { count: 'exact' }).eq('user_id', this.currentUser.id)
      ]);

      return {
        tags: tagsCount.count || 0,
        templates: templatesCount.count || 0,
        contacts: contactsCount.count || 0,
        messages_this_month: 0
      };
    } catch (error) {
      console.error('[SubscriptionService] Error obteniendo uso actual:', error);
      return {
        tags: 0,
        templates: 0,
        contacts: 0,
        messages_this_month: 0
      };
    }
  }

  /**
   * Validar si puede crear un nuevo elemento
   * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
   */
  async canCreate(type) {
    // TEMPORAL: Permitir crear cualquier elemento para desarrollo
    return true;
    
    /* Código original comentado para desarrollo:
    const usage = await this.getCurrentUsage();
    const limitCheck = await this.checkLimit(`max_${type}`, usage[type]);
    
    return limitCheck.allowed;
    */
  }
}

// Exportar instancia singleton
const subscriptionService = new SubscriptionService();

// También hacer disponible globalmente para compatibilidad
if (typeof window !== 'undefined') {
  window.SubscriptionService = SubscriptionService;
  window.subscriptionService = subscriptionService;
}

// Para módulos ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SubscriptionService, subscriptionService };
}
