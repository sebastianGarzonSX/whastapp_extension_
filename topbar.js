/**
 * CRM Topbar - Barra superior minimalista de filtros y etiquetas
 * 🏷️ ADMINISTRADOR ÚNICO DE ETIQUETAS 🏷️
 * 
 * IMPORTANTE: Este topbar es ahora el ÚNICO responsable de administrar
 * toda la lógica de etiquetas en la extensión. El sidebar ya no maneja etiquetas.
 * 
 * Funciona con SimpleLabelsBridge simplificado que SOLO usa LabelStore,
 * que es el único método que funciona correctamente.
 * 
 * Versión mejorada para integración con WhatsApp Business
 */


class CRMTopbar {
  constructor() {
    this.isInitialized = false;
    this.tags = [];
    this.activeFilters = new Set();
    this.activeFilter = 'all'; // Filtro activo actual
    this.topbarElement = null;
    this.tagsContainer = null;
    this.chatFilters = null;
    this.addTagBtn = null;
    this.currentUserId = null;
    
  }

  async init() {
    try {
      
      // 1. Inyectar el topbar
      await this.injectTopbar();
      
      // 2. Cargar estilos
      await this.loadStyles();
      
      // 3. Configurar elementos
      this.setupElements();
      
      // 4. Esperar SimpleLabelsBridge simplificado (máximo 5 segundos)
      const bridgeReady = await this.waitForSimpleLabelsBridge();
      
      // 5. Cargar etiquetas usando SOLO LabelStore
      await this.loadTags();
      
      // 6. Vincular eventos
      this.bindEvents();
      
      // 7. Listo!
      this.isInitialized = true;
      this.lastRefreshTime = new Date().toISOString();
      
      
    } catch (error) {
      console.error('[CRMTopbar] ❌ Error en inicialización:', error);
      // No bloquear, marcar como inicializado de todas formas
      this.isInitialized = true;
    }
  }

  setupElements() {
    if (!this.topbarElement) return;
    
    this.tagsContainer = this.topbarElement.querySelector('#topbarTagsContainer');
    this.chatFilters = this.topbarElement.querySelector('.chat-filters');
    this.addTagBtn = this.topbarElement.querySelector('#addTagBtn');
    this.signatureToggle = this.topbarElement.querySelector('#signatureToggle');
    this.signatureStatus = this.topbarElement.querySelector('#signatureStatus');
    
    // Inicializar estado de la firma
    this.initializeSignatureState();
    
  }

  async waitForDOM() {
    return new Promise((resolve) => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', resolve);
      } else {
        resolve();
      }
    });
  }

  async injectTopbar() {
    try {
      // Verificar si ya existe
      if (document.getElementById('waCrmTopbar')) {
        this.topbarElement = document.getElementById('waCrmTopbar');
        return;
      }

      // Cargar HTML del topbar
      const response = await fetch(chrome.runtime.getURL('topbar.html'));
      const topbarHTML = await response.text();
      
      // Crear elemento temporal para extraer el contenido
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = topbarHTML;
      
      // Obtener el elemento del topbar
      const topbarContent = tempDiv.querySelector('#waCrmTopbar');
      if (!topbarContent) {
        throw new Error('No se pudo cargar el HTML del topbar');
      }

      // Agregar al body
      document.body.appendChild(topbarContent);
      
      // Configurar referencias
      this.topbarElement = topbarContent;
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error inyectando topbar:', error);
      throw error;
    }
  }

  async loadStyles() {
    try {
      // Verificar si los estilos ya están cargados
      if (document.querySelector('link[href*="topbar.css"]')) {
        return;
      }

      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = chrome.runtime.getURL('topbar.css');
      document.head.appendChild(link);
      
      // Esperar a que se carguen los estilos
      await new Promise((resolve) => {
        link.onload = resolve;
        link.onerror = resolve; // Continuar incluso si hay error
      });
      
      
      // Cargar estilos mejorados automáticamente
      await this.loadEnhancedStyles();
      
    } catch (error) {
      console.error('[CRMTopbar] Error cargando estilos:', error);
    }
  }

  /**
   * Cargar estilos mejorados para las etiquetas
   */
  async loadEnhancedStyles() {
    try {
      // Agregar estilos específicos para las mejoras
      if (!document.getElementById('crm-topbar-enhanced-styles')) {
        const enhancedStyles = document.createElement('style');
        enhancedStyles.id = 'crm-topbar-enhanced-styles';
        enhancedStyles.textContent = `
          /* Estilos mejorados para etiquetas */
          .crm-tag.enhanced-tag {
            transition: all 0.3s ease;
            cursor: pointer;
            position: relative;
          }
          
          .crm-tag.enhanced-tag:hover {
            transform: translateY(-1px);
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
          }
          
          .crm-tag.enhanced-tag.active {
            background: var(--tag-color);
            color: white;
            font-weight: 500;
          }
          
          .crm-tag.enhanced-tag .tag-color {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            display: inline-block;
            margin-right: 6px;
          }
          
          .crm-tag.enhanced-tag.active .tag-color {
            background: white !important;
          }
          
          .tag-count {
            background: rgba(0,0,0,0.2);
            color: white;
            font-size: 10px;
            padding: 1px 4px;
            border-radius: 8px;
            margin-left: 4px;
          }
          
          .labelstore-indicator {
            animation: pulse 2s infinite;
          }
          
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
          }
          
          /* Mensajes de estado */
          .no-labels-message, .error-message {
            animation: fadeIn 0.3s ease;
          }
          
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-5px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `;
        document.head.appendChild(enhancedStyles);
      }
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error cargando estilos mejorados:', error);
    }
  }

  /**
   * SOLO adoptar etiquetas del auto-init y renderizar - NO buscar etiquetas nuevas
   */
  async loadTags() {
    try {

      // SOLO adoptar etiquetas ya detectadas por auto-init
      const preExisting = (window.crmTopbar && Array.isArray(window.crmTopbar.tags) && window.crmTopbar.tags.length > 0)
        ? window.crmTopbar.tags
        : [];
      
      if (preExisting.length > 0) {
        this.tags = preExisting;
        this.renderTags();
        return this.tags;
      }

      // Si no hay etiquetas del auto-init, no hacer nada más
      this.tags = [];
      return [];

    } catch (error) {
      console.error('[CRMTopbar] ❌ Error adoptando etiquetas:', error);
      this.tags = [];
      return [];
    }
  }

  /**
   * Último recurso: detectar etiquetas directamente desde métodos internos
   */
  async detectLabelsFromConsole() {
    try {
      
      // Método 1: Verificar si WPP tiene etiquetas
      if (window.WPP && window.WPP.label) {
        try {
          const wppLabels = await window.WPP.label.getAll();
          if (wppLabels && wppLabels.length > 0) {
            this.tags = wppLabels.map(label => ({
              id: label.id || label._serialized || `wpp_${Date.now()}_${Math.random()}`,
              name: label.name || label.displayName || '',
              color: label.hexColor || label.color || '#00a884',
              hexColor: label.hexColor || label.color || '#00a884',
              contactCount: 0,
              source: 'direct-wpp',
              createdAt: new Date().toISOString()
            }));
            return;
          }
        } catch (e) {
        }
      }
      
      // Método 2: Verificar Store.Label (fallback)
      if (window.Store && window.Store.Label) {
        try {
          const storeLabels = window.Store.Label.getAll?.() || [];
          if (storeLabels.length > 0) {
            this.tags = storeLabels.map(label => ({
              id: label.id || `store_${Date.now()}_${Math.random()}`,
              name: label.name || '',
              color: label.color || '#00a884',
              hexColor: label.color || '#00a884',
              contactCount: 0,
              source: 'store-label',
              createdAt: new Date().toISOString()
            }));
            return;
          }
        } catch (e) {
        }
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error en detección directa:', error);
    }
  }

  /**
   * Mostrar mensaje cuando no hay etiquetas
   */
  showNoLabelsMessage() {
    if (!this.tagsContainer) return;
    
    this.tagsContainer.innerHTML = `
      <div class="no-labels-message" style="
        color: #667781;
        font-size: 12px;
        padding: 8px 12px;
        background: #f5f6f6;
        border-radius: 16px;
        white-space: nowrap;
      ">
        📝 No hay etiquetas. Crea una en WhatsApp.
      </div>
    `;
  }

  /**
   * Mostrar mensaje de error
   */
  showErrorMessage(message) {
    if (!this.tagsContainer) return;
    
    this.tagsContainer.innerHTML = `
      <div class="error-message" style="
        color: #d32f2f;
        font-size: 12px;
        padding: 8px 12px;
        background: #ffebee;
        border-radius: 16px;
        white-space: nowrap;
      ">
        ⚠️ ${message}
      </div>
    `;
  }

  /**
   * Método para recargar etiquetas manualmente (útil para debugging)
   */
  async reloadTags() {
    this.tags = [];
    await this.loadTags();
  }

  async getTagsFromStorage() {
    try {
      
      // MÉTODO PRINCIPAL: SimpleLabelsBridge (que ya funciona con LabelStore)
      if (window.SimpleLabelsBridge) {
        try {
          const bridgeLabels = await window.SimpleLabelsBridge.getLabels();
          
          if (bridgeLabels && bridgeLabels.length > 0) {
            const convertedLabels = bridgeLabels.map(label => ({
              id: label.id || `bridge_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
              name: label.name || 'Sin nombre',
              color: label.color || label.hexColor || '#00a884',
              hexColor: label.hexColor || label.color || '#00a884',
              contactCount: label.contactCount || 0,
              source: label.source || 'labelstore',
              createdAt: label.createdAt || new Date().toISOString()
            }));
            
            
            return convertedLabels;
          } else {
          }
        } catch (bridgeError) {
          console.error('[CRMTopbar] ❌ Error usando SimpleLabelsBridge:', bridgeError);
        }
      } else {
      }
      
      // FALLBACK 1: Método DOM viejo (solo si SimpleLabelsBridge no funciona)
      const whatsappTags = await this.getLabelsFromWhatsAppFallback();
      
      if (whatsappTags && whatsappTags.length > 0) {
        return whatsappTags;
      }
      
      // FALLBACK 2: LocalStorage cache
      const userId = this.getCurrentUserId();
      const storageKey = userId ? `wa_crm_${userId}_tags` : 'wa_crm_tags';
      
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        try {
          const tags = JSON.parse(stored);
          if (Array.isArray(tags) && tags.length > 0) {
            return tags;
          }
        } catch (parseError) {
          console.error('[CRMTopbar] Error parseando localStorage:', parseError);
        }
      }
      
      return [];
      
    } catch (error) {
      console.error('[CRMTopbar] ❌ Error crítico obteniendo etiquetas:', error);
      return [];
    }
  }

  /**
   * Método DOM fallback (renombrado para claridad)
   * Solo se usa cuando SimpleLabelsBridge no está disponible
   */
  async getLabelsFromWhatsAppFallback() {
    
    try {
      // Usar el método del sidebar pero adaptado para el topbar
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

      function waitForLabelsMenu(timeoutMs = 3000) { // Reducido el timeout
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
            id: `dom_fallback_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            name,
            color,
            hexColor: color,
            source: 'dom-fallback',
            contactCount: 0,
            createdAt: new Date().toISOString()
          };
        }).filter(x => x !== null && x.name);
      }

      // Flujo principal simplificado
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
      console.error('[CRMTopbar] Error en DOM fallback:', error);
      return [];
    }
  }

  getCurrentUserId() {
    try {
      // Intentar obtener desde el sidebar si está disponible
      if (window.whatsappCRM && window.whatsappCRM.currentUser) {
        return window.whatsappCRM.currentUser.id;
      }
      
      // Intentar obtener desde localStorage
      const session = localStorage.getItem('supabase_session');
      if (session) {
        const parsed = JSON.parse(session);
        return parsed?.user?.id || null;
      }
      
      return null;
    } catch (error) {
      console.error('[CRMTopbar] Error obteniendo user ID:', error);
      return null;
    }
  }

  saveTagsToStorage(tags) {
    return new Promise((resolve) => {
      try {
        const userId = this.getCurrentUserId();
        const storageKey = userId ? `wa_crm_${userId}_tags` : 'wa_crm_tags';
        
        chrome.storage.local.set({ [storageKey]: tags }, () => {
          resolve();
        });
      } catch (error) {
        console.error('[CRMTopbar] Error guardando etiquetas:', error);
        resolve();
      }
    });
  }

  renderTags() {
    try {
      if (!this.tagsContainer) {
        return;
      }
      
      if (!this.tags || this.tags.length === 0) {
        this.showNoLabelsMessage();
        return;
      }
      
      
      // Limpiar contenedor
      this.tagsContainer.innerHTML = '';
      
      // Crear elementos de etiquetas mejorados
      this.tags.forEach((tag, index) => {
        const tagElement = this.createEnhancedTagElement(tag, index);
        this.tagsContainer.appendChild(tagElement);
      });
      
      
      // Añadir indicador de que las etiquetas están conectadas al LabelStore
      this.addLabelStoreIndicator();
      
    } catch (error) {
      console.error('[CRMTopbar] ❌ Error renderizando etiquetas:', error);
      this.showErrorMessage('Error renderizando etiquetas');
    }
  }

  createEnhancedTagElement(tag, index) {
    const tagElement = document.createElement('div');
    tagElement.className = 'crm-tag enhanced-tag';
    tagElement.dataset.tagId = tag.id;
    tagElement.dataset.tagName = tag.name;
    tagElement.dataset.tagSource = tag.source;
    
    // Usar el color real de la etiqueta
    const tagColor = tag.color || tag.hexColor || '#00a884';
    tagElement.style.setProperty('--tag-color', tagColor);
    
    // Marcar como activo si está en filtros activos
    if (this.activeFilters.has(tag.id)) {
      tagElement.classList.add('active', 'filter-active');
    }
    
    // HTML mejorado con información de fuente para debugging
    tagElement.innerHTML = `
      <span class="tag-color" style="background-color: ${tagColor};"></span>
      <span class="tag-name" title="${tag.name} (${tag.source})">${this.escapeHtml(tag.name)}</span>
      ${tag.contactCount > 0 ? `<span class="tag-count">${tag.contactCount}</span>` : ''}
      ${this.isDebugMode() ? `<span class="tag-debug" style="font-size: 10px; opacity: 0.6; margin-left: 4px;">[${tag.source}]</span>` : ''}
    `;
    
    // Agregar evento de click mejorado
    tagElement.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.handleEnhancedTagClick(tagElement, tag);
    });
    
    // Hover para mostrar información adicional
    tagElement.addEventListener('mouseenter', () => {
      this.showTagTooltip(tagElement, tag);
    });
    
    tagElement.addEventListener('mouseleave', () => {
      this.hideTagTooltip();
    });
    
    return tagElement;
  }

  /**
   * Manejar click en etiqueta con SimpleLabelsBridge
   */
  async handleEnhancedTagClick(tagElement, tag) {
    try {
      const isActive = tagElement.classList.contains('active');
      
      
      if (isActive) {
        // Desactivar etiqueta
        tagElement.classList.remove('active', 'filter-active');
        this.activeFilters.delete(tag.id);
        
        // Remover filtro usando SimpleLabelsBridge
        await this.removeEnhancedTagFilter(tag);
      } else {
        // Activar etiqueta
        tagElement.classList.add('active', 'filter-active');
        this.activeFilters.add(tag.id);
        
        // Aplicar filtro usando SimpleLabelsBridge
        await this.applyEnhancedTagFilter(tag);
      }
      
      // Actualizar estado visual
      this.updateTagVisualState(tagElement, !isActive);
      
      // Notificar al sidebar si está disponible
      this.notifySidebarFilterChange();
      
    } catch (error) {
      console.error('[CRMTopbar] ❌ Error en click de etiqueta:', error);
    }
  }

  /**
   * Aplicar filtro usando SimpleLabelsBridge
   */
  async applyEnhancedTagFilter(tag) {
    try {
      
      // Usar SimpleLabelsBridge para aplicar filtro si está disponible
      if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.applyLabelFilter === 'function') {
        const result = await window.SimpleLabelsBridge.applyLabelFilter(tag.name);
        if (result) {
          this.showFilterNotification(`📌 Filtro aplicado: ${tag.name}`, 'success');
          return;
        }
      }
      
      // Fallback: notificar al sidebar
      if (window.whatsappCRM && typeof window.whatsappCRM.filterByTag === 'function') {
        window.whatsappCRM.filterByTag(tag.id, tag.name);
      }
      
      // Fallback adicional: método DOM tradicional
      this.applyDOMFilter(tag.name);
      
    } catch (error) {
      console.error(`[CRMTopbar] ❌ Error aplicando filtro "${tag.name}":`, error);
      this.showFilterNotification(`❌ Error aplicando filtro: ${tag.name}`, 'error');
    }
  }

  /**
   * Remover filtro usando SimpleLabelsBridge
   */
  async removeEnhancedTagFilter(tag) {
    try {
      
      // Intentar limpiar filtros con SimpleLabelsBridge
      if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.clearFilters === 'function') {
        await window.SimpleLabelsBridge.clearFilters();
      }
      
      // Notificar al sidebar sobre filtro removido
      if (window.whatsappCRM && typeof window.whatsappCRM.removeTagFilter === 'function') {
        window.whatsappCRM.removeTagFilter(tag.id);
      }
      
      this.showFilterNotification(`🚫 Filtro removido: ${tag.name}`, 'info');
      
    } catch (error) {
      console.error(`[CRMTopbar] ❌ Error removiendo filtro "${tag.name}":`, error);
    }
  }

  /**
   * Método DOM fallback para aplicar filtros
   */
  applyDOMFilter(tagName) {
    try {
      // Buscar y hacer click en la etiqueta en WhatsApp
      const buttons = document.querySelectorAll('button, div[role="button"], [role="tab"]');
      const targetButton = Array.from(buttons).find(btn => {
        const text = (btn.textContent || '').trim();
        return text === tagName || text.toLowerCase() === tagName.toLowerCase();
      });
      
      if (targetButton) {
        targetButton.click();
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error('[CRMTopbar] Error en filtro DOM:', error);
      return false;
    }
  }

  /**
   * Actualizar estado visual de la etiqueta
   */
  updateTagVisualState(tagElement, isActive) {
    if (isActive) {
      tagElement.style.transform = 'scale(1.05)';
      tagElement.style.boxShadow = '0 2px 8px rgba(0, 168, 132, 0.3)';
    } else {
      tagElement.style.transform = '';
      tagElement.style.boxShadow = '';
    }
  }

  /**
   * Mostrar notificación de filtro
   */
  showFilterNotification(message, type = 'info') {
    const colors = {
      success: '#00a884',
      error: '#d32f2f',
      info: '#1976d2',
      warning: '#f57c00'
    };
    
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 70px;
      right: 20px;
      background: ${colors[type] || colors.info};
      color: white;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      z-index: 99999;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      animation: slideInRight 0.3s ease;
      max-width: 300px;
    `;
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Remover después de 2 segundos
    setTimeout(() => {
      notification.style.animation = 'slideOutRight 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 2000);
  }

  /**
   * Agregar indicador de conexión con LabelStore
   */
  addLabelStoreIndicator() {
    if (!this.tagsContainer) return;
    
    // Solo mostrar si hay etiquetas del LabelStore
    const hasLabelStoreLabels = this.tags.some(tag => 
      tag.source && tag.source.includes('labelstore')
    );
    
    if (hasLabelStoreLabels) {
      const indicator = document.createElement('div');
      indicator.className = 'labelstore-indicator';
      indicator.style.cssText = `
        color: #00a884;
        font-size: 10px;
        font-weight: 500;
        padding: 2px 6px;
        background: rgba(0, 168, 132, 0.1);
        border-radius: 10px;
        margin-left: 8px;
        white-space: nowrap;
        display: flex;
        align-items: center;
        gap: 2px;
      `;
      indicator.innerHTML = `<span>🔗</span><span>LabelStore</span>`;
      indicator.title = 'Etiquetas sincronizadas con WhatsApp LabelStore';
      
      this.tagsContainer.appendChild(indicator);
    }
  }

  /**
   * Mostrar tooltip con información de la etiqueta
   */
  showTagTooltip(tagElement, tag) {
    if (this.currentTooltip) {
      this.hideTagTooltip();
    }
    
    const tooltip = document.createElement('div');
    tooltip.className = 'tag-tooltip';
    tooltip.style.cssText = `
      position: absolute;
      background: #333;
      color: white;
      padding: 8px 10px;
      border-radius: 4px;
      font-size: 11px;
      z-index: 99999;
      pointer-events: none;
      white-space: nowrap;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    `;
    
    const info = [
      `📛 ${tag.name}`,
      `🎨 ${tag.color}`,
      `📦 ${tag.source}`,
      tag.contactCount > 0 ? `👥 ${tag.contactCount} contactos` : null
    ].filter(Boolean);
    
    tooltip.innerHTML = info.join('<br>');
    
    document.body.appendChild(tooltip);
    
    // Posicionar el tooltip
    const rect = tagElement.getBoundingClientRect();
    tooltip.style.top = (rect.bottom + 5) + 'px';
    tooltip.style.left = rect.left + 'px';
    
    this.currentTooltip = tooltip;
  }

  /**
   * Ocultar tooltip
   */
  hideTagTooltip() {
    if (this.currentTooltip) {
      this.currentTooltip.remove();
      this.currentTooltip = null;
    }
  }

  /**
   * Notificar cambio de filtro al sidebar
   */
  notifySidebarFilterChange() {
    if (window.whatsappCRM && typeof window.whatsappCRM.applyTagFilters === 'function') {
      window.whatsappCRM.applyTagFilters(Array.from(this.activeFilters));
    }
  }

  /**
   * Verificar si está en modo debug
   */
  isDebugMode() {
    return localStorage.getItem('crm_debug_mode') === 'true' || 
           window.location.search.includes('debug=true');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  toggleTagFilter(tag) {
    try {
      if (this.activeFilters.has(tag.id)) {
        // Desactivar filtro
        this.activeFilters.delete(tag.id);
        this.removeTagFilter(tag);
      } else {
        // Activar filtro
        this.activeFilters.add(tag.id);
        this.applyTagFilter(tag);
      }
      
      // Actualizar UI
      this.updateTagUI(tag.id);
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error toggling filtro:', error);
    }
  }

  applyTagFilter(tag) {
    try {
      // Notificar al sidebar sobre el filtro aplicado
      if (window.whatsappCRM) {
        window.whatsappCRM.filterByTag(tag.id, tag.name);
      }
      
      // Aplicar filtro en WhatsApp si es posible
      this.applyWhatsAppFilter(tag.name);
      
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtro:', error);
    }
  }

  removeTagFilter(tag) {
    try {
      // Notificar al sidebar sobre el filtro removido
      if (window.whatsappCRM) {
        window.whatsappCRM.removeTagFilter(tag.id);
      }
      
      // Remover filtro de WhatsApp si es posible
      this.removeWhatsAppFilter(tag.name);
      
    } catch (error) {
      console.error('[CRMTopbar] Error removiendo filtro:', error);
    }
  }

  applyWhatsAppFilter(tagName) {
    try {
      // Intentar usar el bridge de etiquetas si está disponible
      if (window.openLabelsAndList && typeof window.openLabelsAndList === 'function') {
        window.openLabelsAndList().then(() => {
          setTimeout(() => {
            window.clickLabelByName(tagName);
          }, 500);
        });
      }
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtro de WhatsApp:', error);
    }
  }

  removeWhatsAppFilter(tagName) {
    try {
      // Intentar limpiar filtros de WhatsApp
      if (window.clearLabelFilters && typeof window.clearLabelFilters === 'function') {
        window.clearLabelFilters();
      }
    } catch (error) {
      console.error('[CRMTopbar] Error removiendo filtro de WhatsApp:', error);
    }
  }

  updateTagUI(tagId) {
    try {
      const tagElement = this.tagsContainer.querySelector(`[data-tag-id="${tagId}"]`);
      if (!tagElement) return;
      
      if (this.activeFilters.has(tagId)) {
        tagElement.classList.add('active', 'filter-active');
      } else {
        tagElement.classList.remove('active', 'filter-active');
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error actualizando UI de etiqueta:', error);
    }
  }

  bindEvents() {
    try {
      // Eventos para filtros de chat
      if (this.chatFilters) {
        this.chatFilters.addEventListener('click', (e) => {
          if (e.target.classList.contains('filter-btn')) {
            this.handleChatFilterClick(e.target);
          }
        });
      }
      
      // Evento para botón agregar etiqueta
      if (this.addTagBtn) {
        this.addTagBtn.addEventListener('click', () => this.handleAddTag());
      }
      
      // Evento para botón de firma automática
      const signatureToggle = this.topbarElement?.querySelector('#signatureToggle');
      if (signatureToggle) {
        signatureToggle.addEventListener('click', () => this.handleSignatureToggle());
      }
      
      // Eventos para etiquetas dinámicas
      if (this.tagsContainer) {
        this.tagsContainer.addEventListener('click', (e) => {
          if (e.target.classList.contains('crm-tag') || e.target.closest('.crm-tag')) {
            const tagEl = e.target.classList.contains('crm-tag') ? e.target : e.target.closest('.crm-tag');
            this.handleTagClick(tagEl);
          }
        });
      }
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error vinculando eventos:', error);
    }
  }

  handleChatFilterClick(filterBtn) {
    try {
      // Remover clase activa de otros botones
      this.chatFilters.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
      });
      
      // Activar botón clickeado
      filterBtn.classList.add('active');
      
      // Obtener filtro seleccionado
      const filter = filterBtn.getAttribute('data-filter');
      this.activeFilter = filter;
      
      // Aplicar filtro en WhatsApp Business
      this.applyWhatsAppFilter(filter);
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtro:', error);
    }
  }

  applyWhatsAppFilter(filter) {
    try {
      // Mapear filtros a nombres en español (como aparecen en WhatsApp Business)
      const filterMap = {
        'all': 'Todos',
        'unread': 'No leídos',
        'groups': 'Grupos',
        'favorites': 'Favoritos'
      };
      
      const filterName = filterMap[filter];
      if (filterName) {
        this.clickOpcionFiltro(filterName);
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtro de WhatsApp:', error);
    }
  }

  clickOpcionFiltro(nombre) {
    try {
      // Buscar todos los elementos que puedan contener opciones
      const candidatos = document.querySelectorAll('[role="tab"], button, div, span');

      // Buscar el que tenga el texto exacto
      const opcion = Array.from(candidatos).find(el => el.innerText?.trim() === nombre);

      if (opcion) {
        opcion.click();
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error('[CRMTopbar] Error haciendo click en opción:', error);
      return false;
    }
  }

  handleAddTag() {
    try {
      // Verificar límites de suscripción antes de permitir crear etiquetas
      if (!this.checkCanCreateTag()) {
        return;
      }
      
      // Mostrar modal o interfaz para agregar nueva etiqueta
      this.showAddTagModal();
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error abriendo modal de etiqueta:', error);
    }
  }

  /**
   * Verificar si el usuario puede crear una nueva etiqueta
   * TEMPORAL: Deshabilitado para desarrollo - siempre retorna true
   */
  checkCanCreateTag() {
    // TEMPORAL: Permitir crear etiquetas para desarrollo
    return true;
    
    /* Código original comentado para desarrollo:
    try {
      // Verificar si hay servicio de suscripciones disponible
      if (window.subscriptionService) {
        const canCreate = window.subscriptionService.canCreate('tags');
        if (!canCreate) {
          // Mostrar modal de upgrade
          window.subscriptionService.showUpgradeModal('tags');
          return false;
        }
      }
      
      return true;
    } catch (error) {
      console.error('[CRMTopbar] Error verificando límites:', error);
      return true; // Permitir en caso de error
    }
    */
  }

  showAddTagModal() {
    // Por ahora solo mostrar un prompt simple
    // Esto se puede mejorar con un modal más sofisticado después
    const tagName = prompt('Nombre de la nueva etiqueta:');
    if (tagName && tagName.trim()) {
      this.createNewTag(tagName.trim());
    }
  }

  async createNewTag(tagName) {
    try {
      // Crear nueva etiqueta en el sistema
      const newTag = {
        id: `tag_${Date.now()}`,
        name: tagName,
        color: this.getRandomTagColor(),
        count: 0
      };
      
      // Agregar a la lista de etiquetas
      this.tags.push(newTag);
      
      // Actualizar UI
      this.renderTags();
      
      // Notificar al sistema de WhatsApp Business para que cree la etiqueta
      this.createWhatsAppLabel(tagName);
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error creando nueva etiqueta:', error);
    }
  }

  createWhatsAppLabel(labelName) {
    // Intentar crear la etiqueta en WhatsApp Business
    try {
      
      // Buscar opciones para crear etiquetas
      const createOptions = [
        'Crear etiqueta',
        'Nueva etiqueta',
        'Agregar etiqueta',
        '+ Nueva etiqueta'
      ];
      
      // Intentar con cada opción
      for (const option of createOptions) {
        if (this.clickOpcionFiltro(option)) {
          // Aquí se podría automatizar el llenado del formulario
          // pero es mejor que el usuario lo haga manualmente por UX
          break;
        }
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error creando etiqueta en WhatsApp:', error);
    }
  }

  getRandomTagColor() {
    const colors = [
      '#00a884', '#7c3aed', '#dc2626', '#ea580c', 
      '#ca8a04', '#16a34a', '#0891b2', '#c2410c'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  handleTagClick(tagEl) {
    try {
      const tagId = tagEl.getAttribute('data-tag-id');
      const isActive = tagEl.classList.contains('active');
      
      if (isActive) {
        // Desactivar etiqueta
        tagEl.classList.remove('active');
        this.activeFilters.delete(tagId);
      } else {
        // Activar etiqueta
        tagEl.classList.add('active');
        this.activeFilters.add(tagId);
      }
      
      // Aplicar filtros en WhatsApp Business
      this.applyTagFilters();
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error manejando click de etiqueta:', error);
    }
  }

  applyTagFilters() {
    try {
      // Notificar al sidebar sobre los filtros activos
      if (window.whatsappCRM) {
        window.whatsappCRM.applyTagFilters(Array.from(this.activeFilters));
      }
      
      // Aplicar filtros en WhatsApp Business si es posible
      this.applyWhatsAppTagFilters();
      
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtros de etiquetas:', error);
    }
  }

  applyWhatsAppTagFilters() {
    // Aplicar filtros de etiquetas en WhatsApp Business
    try {
      const activeTagNames = this.tags
        .filter(tag => this.activeFilters.has(tag.id))
        .map(tag => tag.name);
      
      
      // Aplicar cada etiqueta activa
      activeTagNames.forEach(tagName => {
        this.clickOpcionFiltro(tagName);
      });
      
    } catch (error) {
      console.error('[CRMTopbar] Error aplicando filtros de etiquetas en WhatsApp:', error);
    }
  }

  observeSidebarChanges() {
    try {
      // Observar cambios en el sidebar
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            // Verificar si el sidebar apareció/desapareció
            this.checkSidebarVisibility();
          }
        });
      });
      
      // Observar cambios en el body
      observer.observe(document.body, {
        childList: true,
        subtree: false
      });
      
      // Verificación inicial
      this.checkSidebarVisibility();
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error configurando observer:', error);
    }
  }

  checkSidebarVisibility() {
    try {
      const sidebar = document.querySelector('.wa-crm-sidebar');
      const topbar = document.getElementById('waCrmTopbar');
      
      if (!topbar) return;
      
      if (sidebar && !sidebar.classList.contains('collapsed')) {
        // Sidebar visible, mostrar topbar
        this.showTopbar();
      } else {
        // Sidebar oculto, ocultar topbar
        this.hideTopbar();
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error verificando visibilidad del sidebar:', error);
    }
  }

  showTopbar() {
    try {
      if (this.topbarElement) {
        this.topbarElement.style.display = 'flex';
        
        // Ajustar WhatsApp Web
        this.adjustWhatsAppLayout();
        
      }
    } catch (error) {
      console.error('[CRMTopbar] Error mostrando topbar:', error);
    }
  }

  hideTopbar() {
    try {
      if (this.topbarElement) {
        this.topbarElement.style.display = 'none';
        
        // Restaurar layout de WhatsApp
        this.restoreWhatsAppLayout();
        
      }
    } catch (error) {
      console.error('[CRMTopbar] Error ocultando topbar:', error);
    }
  }

  adjustWhatsAppLayout() {
    try {
      const whatsappApp = document.getElementById('app');
      if (whatsappApp) {
        whatsappApp.style.marginTop = '60px';
        whatsappApp.style.transition = 'margin-top 0.3s ease';
      }
    } catch (error) {
      console.error('[CRMTopbar] Error ajustando layout de WhatsApp:', error);
    }
  }

  restoreWhatsAppLayout() {
    try {
      const whatsappApp = document.getElementById('app');
      if (whatsappApp) {
        whatsappApp.style.marginTop = '48px';
      }
    } catch (error) {
      console.error('[CRMTopbar] Error restaurando layout de WhatsApp:', error);
    }
  }

  // Métodos públicos para integración
  getTags() {
    return this.tags;
  }

  updateTagCount(tagId, newCount) {
    try {
      const tag = this.tags.find(t => t.id === tagId);
      if (tag) {
        tag.contactCount = newCount;
        this.saveTagsToStorage(this.tags);
        
        // Actualizar UI si está renderizado
        const tagElement = this.tagsContainer.querySelector(`[data-tag-id="${tagId}"]`);
        if (tagElement) {
          const countElement = tagElement.querySelector('.tag-count');
          if (countElement) {
            countElement.textContent = newCount;
          }
        }
      }
    } catch (error) {
      console.error('[CRMTopbar] Error actualizando contador de etiqueta:', error);
    }
  }

  // =============== MÉTODOS PÚBLICOS PARA INTEGRACIÓN CRM ===============

  /**
   * Refrescar etiquetas desde SimpleLabelsBridge con retry y debugging mejorado
   */
  async refreshLabelsFromBridge(forceRefresh = false) {
    try {
        // Mostrar información de depuración sobre la petición de refresco
        try {
          console.info('[CRMTopbar] refreshLabelsFromBridge', {
            currentTags: this.tags?.length || 0,
            bridgeAvailable: !!window.SimpleLabelsBridge,
            forceRefresh: forceRefresh,
            isInitialized: this.isInitialized
          });
        } catch (_) {
          /* noop */
        }
      
      if (!window.SimpleLabelsBridge) {
        
        // Intentar detectar directamente si no hay bridge
        await this.detectLabelsFromConsole();
        if (this.tags.length > 0) {
          this.renderTags();
          return true;
        }
        return false;
      }
      
      // Implementar retry para refresh
      const maxRetries = 3;
      let newLabels = null;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          newLabels = await window.SimpleLabelsBridge.getLabels();
          
          if (newLabels && newLabels.length > 0) {
            break;
          } else {
            if (attempt < maxRetries) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }
        } catch (bridgeError) {
          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      }
      
      if (newLabels && newLabels.length > 0) {
        const oldCount = this.tags.length;
        const oldNames = this.tags.map(t => t.name);
        
        // Actualizar etiquetas con normalización mejorada
        this.tags = newLabels.map(label => ({
          id: label.id || `refresh_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          name: label.name || 'Sin nombre',
          color: label.color || label.hexColor || '#00a884',
          hexColor: label.hexColor || label.color || '#00a884',
          contactCount: label.contactCount || 0,
          source: label.source || 'labelstore',
          createdAt: label.createdAt || new Date().toISOString()
        }));
        
        const newNames = this.tags.map(t => t.name);

        // Mostrar resumen de cambios en etiquetas
        try {
          console.info('[CRMTopbar] Resumen de etiquetas actualizadas', {
            antes: { count: oldCount, names: oldNames },
            despues: { count: this.tags.length, names: newNames },
            diferencias: {
              nuevas: newNames.filter(n => !oldNames.includes(n)),
              eliminadas: oldNames.filter(n => !newNames.includes(n))
            }
          });
        } catch (_) {
          /* noop */
        }

        // Re-renderizar
        this.renderTags();
        
        // Guardar en cache
        this.saveTagsToStorage(this.tags);
        
        
        // Mostrar notificación con más detalles
        const message = oldCount !== this.tags.length 
          ? `🔄 Etiquetas actualizadas: ${this.tags.length} disponibles`
          : `✅ ${this.tags.length} etiquetas sincronizadas`;
        this.showFilterNotification(message, 'success');
        
        return true;
      } else {
        
        // Si no hay etiquetas del bridge, intentar detección directa
        await this.detectLabelsFromConsole();
        if (this.tags.length > 0) {
          this.renderTags();
          return true;
        }
        
        // Mostrar mensaje de estado
        this.showFilterNotification('⚠️ No hay etiquetas disponibles', 'warning');
        return false;
      }
      
    } catch (error) {
      console.error('[CRMTopbar] ❌ Error refrescando etiquetas:', error);
      this.showFilterNotification('❌ Error refrescando etiquetas', 'error');
      
      // Intentar fallback en caso de error
      try {
        await this.detectLabelsFromConsole();
        if (this.tags.length > 0) {
          this.renderTags();
          return true;
        }
      } catch (fallbackError) {
        console.error('[CRMTopbar] Error en fallback:', fallbackError);
      }
      
      return false;
    }
  }

  /**
   * Obtener información completa de las etiquetas
   */
  getLabelsInfo() {
    return {
      total: this.tags.length,
      active: this.activeFilters.size,
      sources: [...new Set(this.tags.map(t => t.source))],
      hasLabelStore: this.tags.some(t => t.source && t.source.includes('labelstore')),
      tags: this.tags.map(tag => ({
        id: tag.id,
        name: tag.name,
        color: tag.color,
        source: tag.source,
        isActive: this.activeFilters.has(tag.id)
      }))
    };
  }

  /**
   * Aplicar filtro por nombre de etiqueta (uso externo)
   */
  async applyFilterByName(labelName) {
    try {
      const tag = this.tags.find(t => 
        t.name.toLowerCase() === labelName.toLowerCase()
      );
      
      if (!tag) {
        return false;
      }
      
      const tagElement = this.tagsContainer.querySelector(`[data-tag-id="${tag.id}"]`);
      if (tagElement) {
        await this.handleEnhancedTagClick(tagElement, tag);
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.error(`[CRMTopbar] Error aplicando filtro "${labelName}":`, error);
      return false;
    }
  }

  /**
   * Limpiar todos los filtros activos
   */
  async clearAllFilters() {
    try {
      
      // Desactivar visualmente todas las etiquetas
      this.tagsContainer.querySelectorAll('.crm-tag.active').forEach(tagEl => {
        tagEl.classList.remove('active', 'filter-active');
        this.updateTagVisualState(tagEl, false);
      });
      
      // Limpiar filtros activos
      this.activeFilters.clear();
      
      // Limpiar en SimpleLabelsBridge si está disponible
      if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.clearFilters === 'function') {
        await window.SimpleLabelsBridge.clearFilters();
      }
      
      // Notificar al sidebar
      this.notifySidebarFilterChange();
      
      this.showFilterNotification('🧹 Todos los filtros eliminados', 'info');
      
      
    } catch (error) {
      console.error('[CRMTopbar] Error limpiando filtros:', error);
    }
  }

  /**
   * Auto-refrescar etiquetas periódicamente
   */
  startAutoRefresh(intervalMs = 30000) { // 30 segundos por defecto
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
    }
    
    this.autoRefreshInterval = setInterval(async () => {
      try {
        await this.refreshLabelsFromBridge();
      } catch (error) {
        console.error('[CRMTopbar] Error en auto-refresh:', error);
      }
    }, intervalMs);
    
  }

  /**
   * Detener auto-refrescar
   */
  stopAutoRefresh() {
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
    }
  }

  /**
   * Configurar modo debug para ver información técnica
   */
  setDebugMode(enabled) {
    if (enabled) {
      localStorage.setItem('crm_debug_mode', 'true');
    } else {
      localStorage.removeItem('crm_debug_mode');
    }
    
    // Re-renderizar para mostrar/ocultar información de debug
    if (this.tags.length > 0) {
      this.renderTags();
    }
  }

  /**
   * Obtener estadísticas de uso
   */
  getUsageStats() {
    return {
      totalTags: this.tags.length,
      activeFilters: this.activeFilters.size,
      sources: [...new Set(this.tags.map(t => t.source))],
      lastRefresh: this.lastRefreshTime || null,
      autoRefreshActive: !!this.autoRefreshInterval,
      labelStoreConnected: this.tags.some(t => t.source && t.source.includes('labelstore'))
    };
  }

  /**
   * Método para debugging - mostrar toda la información
   */
  debug() {
    const info = {
      topbar: {
        initialized: this.isInitialized,
        tagsLoaded: this.tags.length,
        activeFilters: Array.from(this.activeFilters),
        autoRefresh: !!this.autoRefreshInterval
      },
      simpleLabelsBridge: {
        available: !!window.SimpleLabelsBridge,
        ready: window.SimpleLabelsBridge?.isReady || false
      },
      tags: this.tags,
      elements: {
        topbarElement: !!this.topbarElement,
        tagsContainer: !!this.tagsContainer,
        chatFilters: !!this.chatFilters
      }
    };
    
    console.table(info.topbar);
    
    return info;
  }

  // =============== MEJORAS EN MÉTODOS EXISTENTES ===============

  /**
   * Esperar a que SimpleLabelsBridge esté disponible
   */
  async waitForSimpleLabelsBridge() {
    
    // SIMPLIFICADO: Esperar máximo 10 segundos
    let attempts = 0;
    while (attempts < 20 && !window.SimpleLabelsBridge) {
      await new Promise(resolve => setTimeout(resolve, 500));
      attempts++;
      
      if (attempts % 4 === 0) {
      }
    }
    
    if (window.SimpleLabelsBridge) {
      return true;
    } else {
      return false;
    }
  }

  // ===== FUNCIONES DE FIRMA AUTOMÁTICA =====

  /**
   * Inicializar estado de la firma
   */
  async initializeSignatureState() {
    try {
      // Esperar a que deviceService esté disponible
      if (window.deviceService && window.deviceService.initialized) {
        const currentDevice = window.deviceService.getCurrentDevice();
        const isEnabled = currentDevice?.is_signature_enabled || false;
        
        this.updateSignatureButton(isEnabled);
        
        // Verificar si tenemos nickname configurado
        if (!currentDevice?.nickname && this.signatureToggle) {
          this.signatureToggle.disabled = true;
          this.signatureToggle.title = "Haz clic para configurar tu nickname y activar firmas";
          this.signatureStatus.textContent = "SETUP";
          this.signatureToggle.style.backgroundColor = '#ff9800';
        }
      } else {
        // Reintentar después de un delay
        setTimeout(() => this.initializeSignatureState(), 1000);
      }
    } catch (error) {
      console.error('[CRMTopbar] Error inicializando estado de firma:', error);
    }
  }

  /**
   * Manejar toggle del botón de firma
   */
  async handleSignatureToggle() {
    try {
      if (!window.deviceService) {
        console.error('[CRMTopbar] DeviceService no disponible');
        return;
      }

      const currentDevice = window.deviceService.getCurrentDevice();
      
      // Si no hay nickname, mostrar prompt para configurarlo
      if (!currentDevice?.nickname) {
        await this.promptNicknameSetup();
        return;
      }

      // Toggle del estado
      const newState = !currentDevice?.is_signature_enabled;
      
      
      // Actualizar configuración
      await window.deviceService.updateDeviceConfig({
        isSignatureEnabled: newState,
        signatureFormat: 'prefix', // Formato: "*Nickname*: mensaje"
        signatureSeparator: ': '
      });
      
      // Actualizar interfaz
      this.updateSignatureButton(newState);
      
      // Mostrar notificación
      const message = newState ? 
        `✅ Firma automática activada como "${currentDevice.nickname}"` : 
        '❌ Firma automática desactivada';
      
      this.showSignatureNotification(message);
      
    } catch (error) {
      console.error('[CRMTopbar] Error toggle firma:', error);
      this.showSignatureNotification('❌ Error al cambiar estado de firma');
    }
  }

  /**
   * Prompt para configurar nickname
   */
  async promptNicknameSetup() {
    try {
      const nickname = prompt(
        '🔤 Configura tu nickname para las firmas automáticas:\n\n' +
        'Este nombre aparecerá en todos tus mensajes como:\n' +
        '*Tu Nickname*: mensaje\n\n' +
        'Ejemplo: *María*: ¡Hola! ¿En qué te puedo ayudar?',
        ''
      );
      
      if (!nickname || nickname.trim().length < 2) {
        if (nickname !== null) { // Si no canceló
          alert('❌ El nickname debe tener al menos 2 caracteres');
        }
        return;
      }

      if (nickname.length > 50) {
        alert('❌ El nickname no puede exceder 50 caracteres');
        return;
      }


      // Actualizar configuración del dispositivo
      await window.deviceService.updateDeviceConfig({
        nickname: nickname.trim(),
        isSignatureEnabled: true,
        signatureFormat: 'prefix',
        signatureSeparator: ': '
      });

      // Actualizar interfaz
      this.signatureToggle.disabled = false;
      this.signatureToggle.style.backgroundColor = '';
      this.signatureToggle.title = 'Toggle de firma automática';
      this.updateSignatureButton(true);
      
      // Mostrar preview
      const preview = window.deviceService.getSignaturePreview('Hola, ¿en qué te puedo ayudar?');
      
      this.showSignatureNotification(
        `✅ Nickname configurado: "${nickname}"\n` +
        `🔤 Preview: ${preview.substring(0, 60)}...`
      );

    } catch (error) {
      console.error('[CRMTopbar] Error configurando nickname:', error);
      this.showSignatureNotification('❌ Error configurando nickname');
    }
  }

  /**
   * Actualizar estado visual del botón
   */
  updateSignatureButton(isEnabled) {
    try {
      if (!this.signatureToggle || !this.signatureStatus) {
        return;
      }


      if (isEnabled) {
        this.signatureToggle.classList.add('active');
        this.signatureStatus.textContent = 'ON';
        this.signatureToggle.style.backgroundColor = '#00a884';
        this.signatureToggle.style.borderColor = '#00a884';
        this.signatureToggle.style.color = '#ffffff';
      } else {
        this.signatureToggle.classList.remove('active');
        this.signatureStatus.textContent = 'OFF';
        this.signatureToggle.style.backgroundColor = '#f5f6f6';
        this.signatureToggle.style.borderColor = '#e4e6ea';
        this.signatureToggle.style.color = '#667781';
      }

    } catch (error) {
      console.error('[CRMTopbar] ❌ Error actualizando botón:', error);
    }
  }

  /**
   * Mostrar notificación de firma
   */
  showSignatureNotification(message) {
    try {
      // Crear notificación temporal
      const notification = document.createElement('div');
      notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 10000;
        max-width: 300px;
        word-wrap: break-word;
        animation: slideIn 0.3s ease;
      `;
      
      // CSS para animación
      if (!document.getElementById('signature-notification-styles')) {
        const styles = document.createElement('style');
        styles.id = 'signature-notification-styles';
        styles.textContent = `
          @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
          }
        `;
        document.head.appendChild(styles);
      }

      notification.textContent = message;
      document.body.appendChild(notification);

      // Auto-remover después de 3 segundos
      setTimeout(() => {
        if (notification.parentElement) {
          notification.remove();
        }
      }, 3000);

    } catch (error) {
      console.error('[CRMTopbar] Error mostrando notificación:', error);
    }
  }
     /**
    * Verificar si las firmas están disponibles
    */
   isSignatureEnabled() {
     return window.deviceService && 
            window.deviceService.isSignatureEnabled && 
            window.deviceService.isSignatureEnabled();
   }

  /**
   * Mostrar notificación de firma
   */
  showSignatureNotification(message) {
    // Crear notificación temporal
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 60px;
      right: 20px;
      background: #00a884;
      color: white;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      z-index: 99999;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideInRight 0.3s ease;
    `;
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Remover después de 3 segundos
    setTimeout(() => {
      notification.style.animation = 'slideOutRight 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
    
    // Agregar estilos de animación si no existen
    if (!document.getElementById('signatureNotificationStyles')) {
      const styles = document.createElement('style');
      styles.id = 'signatureNotificationStyles';
      styles.textContent = `
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOutRight {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(100%); opacity: 0; }
        }
      `;
      document.head.appendChild(styles);
    }
  }

  // ===== FIN FUNCIONES DE FIRMA =====

  destroy() {
    try {
      // Remover observer si existe
      if (this.observer) {
        this.observer.disconnect();
      }
      
      // Remover topbar del DOM
      if (this.topbarElement && this.topbarElement.parentNode) {
        this.topbarElement.parentNode.removeChild(this.topbarElement);
      }
      
      // Restaurar layout de WhatsApp
      this.restoreWhatsAppLayout();
      
      this.isInitialized = false;
      
    } catch (error) {
      console.error('[CRMTopbar] Error destruyendo:', error);
    }
  }

  /**
   * Método específico para detectar etiquetas SOLO desde LabelStore
   * Sin otros métodos fallback - solo el que funciona
   */
  async detectLabelsFromLabelStoreDirect() {
    try {
      
      // ÚNICO MÉTODO: LabelStore que es el que funciona
      if (window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.LabelStore) {
        try {
          const labelStore = window.WPP.whatsapp.LabelStore;
          if (labelStore.getModelsArray) {
            const labelModels = labelStore.getModelsArray();
            if (labelModels && labelModels.length > 0) {
              this.tags = labelModels.map(label => ({
                id: label.id || `labelstore_direct_${Date.now()}_${Math.random()}`,
                name: label.name || label.displayName || '',
                color: label.hexColor || label.color || '#00a884',
                hexColor: label.hexColor || label.color || '#00a884',
                contactCount: 0,
                source: 'labelstore-direct',
                createdAt: new Date().toISOString()
              }));
              return;
            }
          }
        } catch (e) {
        }
      }
      
    } catch (error) {
      console.error('[CRMTopbar] Error en detección directa LabelStore:', error);
    }
  }

  /**
   * Función de testing específica para el topbar
   */
  testTopbarLabels() {
    
    const info = {
      topbarReady: this.isInitialized,
      currentLabels: this.tags?.length || 0,
      labelNames: this.tags?.map(t => t.name) || [],
      bridgeAvailable: !!window.SimpleLabelsBridge,
      labelStoreAvailable: !!window.WPP?.whatsapp?.LabelStore
    };
    
    console.table(info);
    
    if (info.currentLabels > 0) {
    } else {
      this.loadTags().then(tags => {
      });
    }
    
    return info;
  }
}

// ARREGLO DIRECTO: Auto-inicializar INMEDIATAMENTE y de forma más agresiva

// Función mejorada de inicialización inmediata
function inicializarTopbarDirecto() {
  
  try {
    // Solo crear si no existe o no está inicializado
    if (!window.crmTopbar || !window.crmTopbar.isInitialized) {
      const topbar = new CRMTopbar();
      window.crmTopbar = topbar;
      
      // Inicializar inmediatamente
      topbar.init().then(() => {
      }).catch(error => {
        console.error('[CRMTopbar] ❌ Error en inicialización directa:', error);
      });
      
      return topbar;
    } else {
      return window.crmTopbar;
    }
  } catch (error) {
    console.error('[CRMTopbar] ❌ Error en inicialización directa:', error);
    return null;
  }
}

// EJECUCIÓN INMEDIATA Y AGRESIVA

// =============== FUNCIONES GLOBALES DE DEBUG Y CORRECCIÓN ===============

/**
 * Función global para forzar sincronización de etiquetas desde consola
 */
window.forzarSincronizacionEtiquetas = async function() {
  try {
    
    if (!window.crmTopbar) {
      console.error('❌ [DEBUG] CRM Topbar no disponible');
      return false;
    }
    
    // Mostrar información de depuración sobre el estado actual del Topbar
    try {
      console.info('[CRMTopbar] forzarSincronizacionEtiquetas - estado', {
        isInitialized: window.crmTopbar.isInitialized,
        currentTags: window.crmTopbar.tags?.length || 0,
        bridgeAvailable: !!window.SimpleLabelsBridge
      });
    } catch (_) {
      /* noop */
    }
    
    // Paso 1: Verificar SimpleLabelsBridge
    if (window.SimpleLabelsBridge) {
      try {
        const bridgeLabels = await window.SimpleLabelsBridge.getLabels();
      } catch (e) {
        console.error('❌ [DEBUG] Error obteniendo etiquetas del bridge:', e);
      }
    }
    
    // Paso 2: Forzar refresh del topbar
    const success = await window.crmTopbar.refreshLabelsFromBridge(true);
    
    // Paso 3: Si no funcionó, intentar detección directa
    if (!success || window.crmTopbar.tags?.length === 0) {
      await window.crmTopbar.detectLabelsFromConsole();
      window.crmTopbar.renderTags();
    }
    
    // Paso 4: Verificar resultado final
    const finalCount = window.crmTopbar.tags?.length || 0;
    const finalNames = window.crmTopbar.tags?.map(t => t.name) || [];
    // Registrar información final de la sincronización forzada
    try {
      console.info('[DEBUG] Resultado de sincronización forzada', {
        etiquetasEnTopbar: finalCount,
        nombres: finalNames,
        success: finalCount > 0
      });
    } catch (_) {
      /* noop */
    }
    return finalCount > 0;
    
  } catch (error) {
    console.error('❌ [DEBUG] Error en sincronización forzada:', error);
    return false;
  }
};

/**
 * Función global para diagnosticar el estado completo del sistema de etiquetas
 */
window.diagnosticarEtiquetas = async function() {
  try {
    
    const diagnostic = {
      timestamp: new Date().toISOString(),
      topbar: {},
      sidebar: {},
      bridge: {},
      wpp: {},
      store: {}
    };
    
    // Diagnóstico del Topbar
    if (window.crmTopbar) {
      diagnostic.topbar = {
        exists: true,
        isInitialized: window.crmTopbar.isInitialized,
        tags: window.crmTopbar.tags?.length || 0,
        tagNames: window.crmTopbar.tags?.map(t => t.name) || []
      };
    } else {
      diagnostic.topbar = { exists: false };
    }
    
    // Diagnóstico del Sidebar
    if (window.sidebarCRM) {
      diagnostic.sidebar = {
        exists: true,
        tags: window.sidebarCRM.tags?.length || 0,
        tagNames: window.sidebarCRM.tags?.map(t => t.name) || [],
        topbarConnected: window.sidebarCRM.topbarConnected
      };
    } else {
      diagnostic.sidebar = { exists: false };
    }
    
    // Diagnóstico del SimpleLabelsBridge
    if (window.SimpleLabelsBridge) {
      try {
        const bridgeLabels = await window.SimpleLabelsBridge.getLabels();
        diagnostic.bridge = {
          exists: true,
          labels: bridgeLabels?.length || 0,
          labelNames: bridgeLabels?.map(l => l.name) || []
        };
      } catch (e) {
        diagnostic.bridge = { exists: true, error: e.message };
      }
    } else {
      diagnostic.bridge = { exists: false };
    }
    
    // Diagnóstico WPP
    if (window.WPP && window.WPP.label) {
      try {
        const wppLabels = await window.WPP.label.getAll();
        diagnostic.wpp = {
          exists: true,
          labels: wppLabels?.length || 0,
          labelNames: wppLabels?.map(l => l.name || l.displayName) || []
        };
      } catch (e) {
        diagnostic.wpp = { exists: true, error: e.message };
      }
    } else {
      diagnostic.wpp = { exists: false };
    }
    
    // Diagnóstico Store
    if (window.Store && window.Store.Label) {
      try {
        const storeLabels = window.Store.Label.getAll?.() || [];
        diagnostic.store = {
          exists: true,
          labels: storeLabels.length,
          labelNames: storeLabels.map(l => l.name) || []
        };
      } catch (e) {
        diagnostic.store = { exists: true, error: e.message };
      }
    } else {
      diagnostic.store = { exists: false };
    }
    
    
    // Análisis y recomendaciones
    
    if (diagnostic.bridge.exists && diagnostic.bridge.labels > 0) {
    } else {
    }
    
    if (diagnostic.topbar.exists && diagnostic.topbar.tags > 0) {
    } else {
    }
    
    if (diagnostic.wpp.exists && diagnostic.wpp.labels > 0) {
    } else {
    }
    
    return diagnostic;
    
  } catch (error) {
    console.error('❌ [DIAGNOSTIC] Error en diagnóstico:', error);
    return null;
  }
};

/**
 * Función para reparar el sistema de etiquetas completamente
 */
window.repararSistemaEtiquetas = async function() {
  try {
    
    let repairCount = 0;
    
    // Paso 1: Re-inicializar SimpleLabelsBridge si es necesario
    if (!window.SimpleLabelsBridge) {
      repairCount++;
    }
    
    // Paso 2: Forzar refresh del topbar
    if (window.crmTopbar) {
      await window.crmTopbar.refreshLabelsFromBridge(true);
      repairCount++;
    }
    
    // Paso 3: Sincronizar desde sidebar si existe
    if (window.sidebarCRM && typeof window.sidebarCRM.sincronizarEtiquetasConTopbar === 'function') {
      await window.sidebarCRM.sincronizarEtiquetasConTopbar();
      repairCount++;
    }
    
    // Paso 4: Verificar resultado
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const finalDiagnostic = await window.diagnosticarEtiquetas();
    const success = finalDiagnostic?.topbar?.tags > 0;
    
    
    if (success) {
    } else {
    }
    
    return success;
    
  } catch (error) {
    console.error('❌ [REPAIR] Error en reparación:', error);
    return false;
  }
};

// Mostrar funciones disponibles
inicializarTopbarDirecto();

// REINTENTOS AGRESIVOS
setTimeout(inicializarTopbarDirecto, 50);
setTimeout(inicializarTopbarDirecto, 200);
setTimeout(inicializarTopbarDirecto, 500);
setTimeout(inicializarTopbarDirecto, 1000);
setTimeout(inicializarTopbarDirecto, 2000);

// También al cargar el DOM por si acaso
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', inicializarTopbarDirecto);
} else {
  setTimeout(inicializarTopbarDirecto, 10);
}

// =============== INICIALIZACIÓN MANUAL FORZADA ===============

/**
 * Función para forzar inicialización manual del topbar
 * Útil cuando la auto-inicialización falla
 */
window.forzarInicializacionTopbar = async function() {
  try {
    
    // Verificar si ya existe
    if (window.crmTopbar && window.crmTopbar.isInitialized) {
      return window.crmTopbar;
    }
    
    // Crear nueva instancia
    const topbar = new CRMTopbar();
    window.crmTopbar = topbar;
    
    // Inicializar
    await topbar.init();
    
    
    return topbar;
    
  } catch (error) {
    console.error('❌ [MANUAL] Error en inicialización forzada:', error);
    return null;
  }
};

/**
 * Función de debugging completo del sistema
 */
window.debugTopbarCompleto = async function() {
  
  const debug = {
    timestamp: new Date().toISOString(),
    classExists: typeof CRMTopbar !== 'undefined',
    instanceExists: !!window.crmTopbar,
    isInitialized: window.crmTopbar?.isInitialized || false,
    bridgeExists: !!window.SimpleLabelsBridge,
    labelStoreExists: !!window.WPP?.whatsapp?.LabelStore,
    topbarDOMExists: !!document.getElementById('waCrmTopbar')
  };
  
  console.table(debug);
  
  // Si no existe, forzar inicialización
  if (!debug.instanceExists || !debug.isInitialized) {
    const topbar = await window.forzarInicializacionTopbar();
    
    if (topbar) {
      debug.instanceExists = true;
      debug.isInitialized = topbar.isInitialized;
      debug.topbarDOMExists = !!document.getElementById('waCrmTopbar');
      
      console.table(debug);
    }
  }
  
  // Test de etiquetas
  if (window.crmTopbar) {
    window.crmTopbar.testTopbarLabels();
  }
  
  return debug;
};

// =============== FIN INICIALIZACIÓN MANUAL ===============

// Exportar para uso global
window.CRMTopbar = CRMTopbar;
window.initCRMTopbar = inicializarTopbarDirecto; 