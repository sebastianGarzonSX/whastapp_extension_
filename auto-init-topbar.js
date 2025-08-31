/**
 * AUTO-INICIALIZACIÓN ROBUSTA DEL TOPBAR CON ETIQUETAS
 * Versión defensiva que maneja errores de undefined
 */

(function() {
  'use strict';
  
  // Funciones de logging más defensivas
  const safeLog = (...args) => {
    try {
    } catch (e) {
      // Fallback si console no está disponible
    }
  };
  
  const safeWarn = (...args) => {
    try {
    } catch (e) {
      // Fallback silencioso
    }
  };
  
  const safeError = (...args) => {
    try {
      console.error('[AutoInitTopbar]', ...args);
    } catch (e) {
      // Fallback silencioso
    }
  };

  let initAttempts = 0;
  const maxAttempts = 15;
  let isInitialized = false;
  // Radar attempts (separate to not interfere with topbar init)
  let radarInitAttempts = 0;
  const radarMaxAttempts = 20;

  /**
   * Verificaciones defensivas
   */
  function safeCheck(fn, fallback = false) {
    try {
      return fn();
    } catch (e) {
      return fallback;
    }
  }

  function isWhatsAppReady() {
    return safeCheck(() => {
      return !!(
        document.querySelector('[data-testid="chat-list"]') || 
        document.querySelector('#main') ||
        document.querySelector('#side')
      );
    });
  }

  function isSimpleLabelsBridgeReady() {
    return safeCheck(() => {
      return !!(window.SimpleLabelsBridge && 
               typeof window.SimpleLabelsBridge.getLabels === 'function');
    });
  }

  function isLabelStoreReady() {
    return safeCheck(() => {
      return !!(window.WPP && 
               window.WPP.whatsapp && 
               window.WPP.whatsapp.LabelStore);
    });
  }

  function isOnWhatsApp() {
    return safeCheck(() => {
      return window.location && 
             window.location.href && 
             window.location.href.includes('web.whatsapp.com');
    });
  }

  /**
   * Función principal de auto-inicialización
   */
  async function autoInitTopbar() {
    if (isInitialized) return;
    
    initAttempts++;
    safeLog(`🚀 Auto-init intento ${initAttempts}/${maxAttempts}`);

    try {
      // 1. Verificar que estamos en WhatsApp
      if (!isOnWhatsApp()) {
        safeWarn('No estamos en WhatsApp Web');
        return;
      }

      // 2. Verificar que WhatsApp esté cargado
      if (!isWhatsAppReady()) {
        safeLog('WhatsApp no está listo, esperando...');
        if (initAttempts < maxAttempts) {
          setTimeout(autoInitTopbar, 3000);
        }
        return;
      }

      // 3. Verificar SimpleLabelsBridge
      if (!isSimpleLabelsBridgeReady()) {
        safeLog('SimpleLabelsBridge no está listo, esperando...');
        if (initAttempts < maxAttempts) {
          setTimeout(autoInitTopbar, 2000);
        }
        return;
      }

      // 4. Verificar LabelStore
      if (!isLabelStoreReady()) {
        safeLog('LabelStore no está listo, esperando...');
        if (initAttempts < maxAttempts) {
          setTimeout(autoInitTopbar, 2000);
        }
        return;
      }

      // 5. Obtener etiquetas con manejo de errores
      safeLog('📦 Obteniendo etiquetas...');
      let etiquetas = [];
      
      try {
        etiquetas = await window.SimpleLabelsBridge.getLabels();
      } catch (labelsError) {
        safeError('Error obteniendo etiquetas:', labelsError);
        if (initAttempts < maxAttempts) {
          setTimeout(autoInitTopbar, 3000);
        }
        return;
      }
      
      if (!etiquetas || !Array.isArray(etiquetas) || etiquetas.length === 0) {
        safeWarn('No se encontraron etiquetas válidas');
        if (initAttempts < maxAttempts) {
          setTimeout(autoInitTopbar, 3000);
        }
        return;
      }

      safeLog(`✅ ${etiquetas.length} etiquetas obtenidas`);

      // 6. Manejo seguro del topbar
      let topbarContainer = findExistingTopbar();
      
      if (!topbarContainer) {
        safeLog('🔨 Creando nuevo topbar...');
        topbarContainer = createTopbar();
      } else {
        safeLog('✅ Usando topbar existente');
      }

      if (!topbarContainer) {
        safeError('No se pudo crear o encontrar el topbar');
        return;
      }

      // 7. Renderizar etiquetas
      await renderEtiquetasEnTopbar(topbarContainer, etiquetas);

      // 8. Crear objeto global de forma segura
      if (!window.crmTopbar) {
        window.crmTopbar = createSafeTopbarObject(topbarContainer, etiquetas);
      }

      // 9. Ajustar layout
      adjustWhatsAppLayout();

      isInitialized = true;
      safeLog('🎉 ¡AUTO-INICIALIZACIÓN COMPLETADA!');
      safeLog(`📊 ${etiquetas.length} etiquetas en topbar`);

      // Disparar evento
      try {
        window.dispatchEvent(new CustomEvent('TopbarAutoInitialized', {
          detail: { tags: etiquetas.length }
        }));
      } catch (e) {
        // Ignore si no se puede disparar el evento
      }

    } catch (err) {
      safeError('Error en auto-inicialización:', err);
      
      if (initAttempts < maxAttempts) {
        setTimeout(autoInitTopbar, 5000);
      }
    }
  }

  /**
   * Buscar topbar existente de forma segura
   */
  function findExistingTopbar() {
    try {
      // Buscar por ID
      let existing = document.getElementById('waCrmTopbar');
      if (existing) {
        safeLog('📍 Topbar encontrado por ID');
        return existing;
      }

      // Buscar por características
      const candidates = document.querySelectorAll('div[style*="position: fixed"]');
      for (const candidate of candidates) {
        try {
          const style = window.getComputedStyle(candidate);
          if (style.position === 'fixed' && 
              style.top === '0px' && 
              candidate.textContent && 
              candidate.textContent.includes('Etiquetas')) {
            safeLog('📍 Topbar encontrado por características');
            return candidate;
          }
        } catch (e) {
          // Continuar con el siguiente candidato
        }
      }
    } catch (e) {
      safeError('Error buscando topbar existente:', e);
    }

    return null;
  }

  // === RADAR: contenedor sobre la lista de chats ===
  function findChatListElement() {
    try {
      // Soporte multi-idioma básico
      return (
        document.querySelector('[aria-label="Lista de chats"]') ||
        document.querySelector('[aria-label="Chat list"]') ||
        document.querySelector('[data-testid="chat-list"]')
      );
    } catch (e) {
      return null;
    }
  }

  function ensureRadarContainer() {
    try {
      // Si ya existe, nada que hacer
      if (document.getElementById('waCrmRadar')) return;

      const chatListEl = findChatListElement();
      if (!chatListEl) {
        // Reintentos desacoplados del resto de inits
        if (radarInitAttempts < radarMaxAttempts) {
          radarInitAttempts++;
          setTimeout(ensureRadarContainer, 1500);
        }
        return;
      }

      const radarDiv = document.createElement('div');
      radarDiv.id = 'waCrmRadar';
      radarDiv.setAttribute('data-source', 'crm-radar');
      radarDiv.style.cssText = [
        'width: 100%',
        'min-height: 40px',
        'box-sizing: border-box',
        'display: flex',
        'align-items: center',
        'gap: 8px',
        'padding: 6px 8px',
        'background: rgba(0, 168, 132, 0.08)',
        'backdrop-filter: saturate(120%)',
        'border-bottom: 1px solid rgba(0,0,0,0.06)'
      ].join(';');

      // Botones flotantes con imagen de perfil predeterminada
      radarDiv.innerHTML = `
        <div style="
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background: linear-gradient(135deg, #00a884 0%, #00926d 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 2px 10px rgba(0,0,0,0.18);
          transition: all 0.2s ease;
          user-select: none;
        " onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
          <div style="
            width: 42px;
            height: 42px;
            border-radius: 50%;
            background: white;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            color: #00a884;
            font-weight: bold;
          ">👤</div>
        </div>
        <div style="
          width: 56px;
          height: 56px;
          border-radius: 50%;
          background: linear-gradient(135deg, #7b61ff 0%, #5a38ff 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 2px 10px rgba(0,0,0,0.18);
          transition: all 0.2s ease;
          user-select: none;
        " onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
          <div style="
            width: 42px;
            height: 42px;
            border-radius: 50%;
            background: white;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            color: #6a5acd;
            font-weight: bold;
          ">👤</div>
        </div>
      `;

      // Insertar inmediatamente antes de la lista de chats
      const parent = chatListEl.parentNode;
      if (parent) {
        parent.insertBefore(radarDiv, chatListEl);
        safeLog('📡 Contenedor RADAR creado sobre la lista de chats');
      }
    } catch (e) {
      safeError('Error creando contenedor RADAR:', e);
    }
  }

  // Diagnóstico no bloqueante de ContactStore (protegido y con logs seguros)
  try {
    if (window.WPP?.whatsapp?.ContactStore) {
      safeLog('🔍 Diagnosticando ContactStore...');
      const contactStore = window.WPP.whatsapp.ContactStore;
      let contactModels = [];

      if (Array.isArray(contactStore)) {
        contactModels = contactStore;
      } else if (Array.isArray(contactStore.models)) {
        contactModels = contactStore.models;
      } else if (typeof contactStore.getModelsArray === 'function') {
        contactModels = contactStore.getModelsArray();
      } else {
        safeWarn('⚠️ No se pudo determinar la estructura de ContactStore');
      }

      safeLog(`📊 ContactStore contiene ${contactModels.length} contactos`);
      const diagnosticContacts = contactModels.slice(0, 5).map(c => ({
        id: c.id?._serialized || c.id || null,
        name: c.name || c.pushname || c.formattedName || '',
        isGroup: !!c.isGroup,
        isMe: !!c.isMe,
        phone: c.id?.user || '',
        labels: Array.isArray(c.labels) ? c.labels : []
      }));

      safeLog('🧪 Ejemplo de contactos:', diagnosticContacts);
    } else {
      safeWarn('⚠️ ContactStore no está disponible en WPP.whatsapp');
    }
  } catch (contactError) {
    safeError('❌ Error diagnosticando ContactStore:', contactError);
  }

  /**
   * Crear topbar de forma segura
   */
  function createTopbar() {
    try {
      const topbarHTML = `
        <div id="waCrmTopbar" style="
          position: fixed; top: 0; left: 0; right: 0; height: 50px;
          background: linear-gradient(135deg, #00a884 0%, #00926d 100%);
          z-index: 999999; display: flex; align-items: center; padding: 0 16px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        ">
          <div style="color: white; font-weight: 600; margin-right: 16px; display: flex; align-items: center; gap: 8px;">
            <span>🏷️</span>
            <span>Etiquetas</span>
            <span id="topbarTagCount" style="
              background: rgba(255,255,255,0.2); 
              padding: 2px 6px; 
              border-radius: 10px; 
              font-size: 10px;
            ">0</span>
          </div>
          <div id="topbarTagsContainer" style="
            display: flex; gap: 8px; flex: 1; overflow-x: auto;
            scrollbar-width: thin;
          "></div>
          <div style="color: rgba(255,255,255,0.8); font-size: 10px; margin-left: 12px;">
            ✅ Auto
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('afterbegin', topbarHTML);
      return document.getElementById('waCrmTopbar');
      
    } catch (e) {
      safeError('Error creando topbar:', e);
      return null;
    }
  }

  /**
   * Garantizar que el topbar sea visible
   */
  function ensureTopbarVisible(topbarElement) {
    try {
      if (!topbarElement) return;
      topbarElement.style.display = 'flex';
      topbarElement.style.zIndex = '999999';
      
      // Observer para re-forzar visibilidad si otro script lo oculta
      const observer = new MutationObserver(() => {
        try {
          const display = window.getComputedStyle(topbarElement).display;
          if (display === 'none') {
            topbarElement.style.display = 'flex';
          }
        } catch (e) {}
      });
      observer.observe(topbarElement, { attributes: true, attributeFilter: ['style', 'class'] });
    } catch (e) {
      // silencioso
    }
  }

  /**
   * Renderizar etiquetas en el contenedor del topbar o delegar al CRMTopbar si existe
   */
  async function renderEtiquetasEnTopbar(topbarElement, etiquetas) {
    try {
      // SIEMPRE guardar las etiquetas en window.crmTopbar para que el CRMTopbar las pueda adoptar
      if (!window.crmTopbar) {
        window.crmTopbar = {};
      }
      window.crmTopbar.tags = etiquetas;
      safeLog(`💾 Etiquetas guardadas en window.crmTopbar.tags (${etiquetas.length})`);

      // Si el CRMTopbar real está disponible, delegar en él para evitar duplicidad de lógica
      if (window.crmTopbar && typeof window.crmTopbar.renderTags === 'function') {
        window.crmTopbar.renderTags();
        ensureTopbarVisible(topbarElement);
        safeLog('✅ Render delegada al CRMTopbar');
        return;
      }
    } catch (e) {
      // Si falla la delegación, continuar con el render nativo de este archivo
    }

    // Render nativo (versión segura)
    const container = topbarElement.querySelector('#topbarTagsContainer');
    const countElement = topbarElement.querySelector('#topbarTagCount');
    
    if (!container) {
      safeError('No se encontró contenedor de etiquetas');
      return;
    }

    safeLog(`🎨 Renderizando ${etiquetas.length} etiquetas (nativo)...`);

    // Limpiar y actualizar contador
    container.innerHTML = '';
    if (countElement) {
      countElement.textContent = etiquetas.length;
    }

    // Crear elemento para cada etiqueta
    etiquetas.forEach((etiqueta) => {
      try {
        if (!etiqueta || !etiqueta.name) return;

        const tagElement = document.createElement('div');
        tagElement.className = 'topbar-tag';
        tagElement.dataset.tagId = etiqueta.id || 'unknown';
        tagElement.dataset.tagName = etiqueta.name || 'Sin nombre';
        
        tagElement.style.cssText = `
          background: rgba(255,255,255,0.9);
          color: #333;
          padding: 4px 12px;
          border-radius: 16px;
          font-size: 12px;
          font-weight: 500;
          white-space: nowrap;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          transition: all 0.2s ease;
          user-select: none;
        `;
        
        tagElement.innerHTML = `
          <span style="
            width: 8px; 
            height: 8px; 
            border-radius: 50%; 
            background: ${etiqueta.color || '#00a884'};
            flex-shrink: 0;
          "></span>
          <span>${escapeHtml(etiqueta.name || 'Sin nombre')}</span>
        `;
        
        // Eventos seguros
        tagElement.addEventListener('mouseenter', () => {
          try {
            tagElement.style.background = 'white';
            tagElement.style.transform = 'translateY(-1px)';
          } catch (e) {}
        });
        
        tagElement.addEventListener('mouseleave', () => {
          try {
            tagElement.style.background = 'rgba(255,255,255,0.9)';
            tagElement.style.transform = 'translateY(0)';
          } catch (e) {}
        });

        tagElement.addEventListener('click', () => {
          try {
            safeLog(`🏷️ Click: ${etiqueta.name}`);
            if (window.SimpleLabelsBridge && 
                window.SimpleLabelsBridge.applyLabelFilter) {
              window.SimpleLabelsBridge.applyLabelFilter(etiqueta.name);
            }
          } catch (e) {
            safeError('Error en click de etiqueta:', e);
          }
        });
        
        container.appendChild(tagElement);
      } catch (e) {
        safeError('Error renderizando etiqueta individual:', e);
      }
    });

    ensureTopbarVisible(topbarElement);
    safeLog(`✅ ${etiquetas.length} etiquetas renderizadas`);
  }

  /**
   * Crear objeto topbar seguro
   */
  function createSafeTopbarObject(topbarElement, etiquetas) {
    try {
      return {
        isInitialized: true,
        tags: etiquetas || [],
        tagsContainer: topbarElement ? topbarElement.querySelector('#topbarTagsContainer') : null,
        topbarElement: topbarElement,
        
        refreshLabels: async function() {
          try {
            safeLog('🔄 Refrescando etiquetas...');
            const newLabels = await window.SimpleLabelsBridge.getLabels();
            this.tags = newLabels || [];
            await renderEtiquetasEnTopbar(this.topbarElement, this.tags);
            safeLog(`✅ ${this.tags.length} etiquetas refrescadas`);
          } catch (e) {
            safeError('Error refrescando:', e);
          }
        },

        testTopbarLabels: function() {
          try {
            safeLog('🧪 Testing topbar:');
            safeLog(`✅ ${this.tags.length} etiquetas`);
            return { 
              initialized: this.isInitialized, 
              tags: this.tags.length, 
              visible: !!this.topbarElement 
            };
          } catch (e) {
            return { error: 'Error en test' };
          }
        }
      };
    } catch (e) {
      safeError('Error creando objeto topbar:', e);
      return { isInitialized: false, tags: [] };
    }
  }

  /**
   * Ajustar layout de forma segura
   */
  function adjustWhatsAppLayout() {
    try {
      const app = document.getElementById('app');
      if (app && app.style.marginTop !== '50px') {
        app.style.marginTop = '50px';
        app.style.transition = 'margin-top 0.3s ease';
        safeLog('📐 Layout ajustado');
      }
    } catch (e) {
      safeError('Error ajustando layout:', e);
    }
  }

  /**
   * Escape HTML seguro
   */
  function escapeHtml(text) {
    try {
      if (!text) return '';
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    } catch (e) {
      return String(text || '');
    }
  }

  // =============== INICIALIZACIÓN SEGURA ===============

  // Función de debugging defensiva
  window.debugAutoTopbar = function() {
    try {
      safeLog('🔍 Debug Auto-Init:');
      const debug = {
        initialized: isInitialized,
        attempts: initAttempts,
        crmTopbarExists: !!window.crmTopbar,
        topbarDOM: !!document.getElementById('waCrmTopbar'),
        simpleLabelsBridge: isSimpleLabelsBridgeReady(),
        labelStore: isLabelStoreReady(),
        whatsappReady: isWhatsAppReady(),
        onWhatsApp: isOnWhatsApp()
      };
      
      console.table(debug);
      
      if (window.crmTopbar && window.crmTopbar.testTopbarLabels) {
        return window.crmTopbar.testTopbarLabels();
      }
      
      return debug;
    } catch (e) {
      return { error: 'Error en debug', message: e.message };
    }
  };

  // Auto-iniciar de forma segura
  function startAutoInit() {
    try {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          // Asegurar contenedor RADAR lo antes posible
          setTimeout(ensureRadarContainer, 1000);
          setTimeout(autoInitTopbar, 2000);
        });
      } else {
        // Asegurar contenedor RADAR lo antes posible
        setTimeout(ensureRadarContainer, 1000);
        setTimeout(autoInitTopbar, 3000);
      }
    } catch (e) {
      safeError('Error iniciando auto-init:', e);
      // Fallback - intentar de todas formas
      setTimeout(ensureRadarContainer, 2000);
      setTimeout(autoInitTopbar, 5000);
    }
  }

  // Exponer inicialización manual robusta (minimalista, sin depender de CRMTopbar en otro mundo)
  window.inicializacionManualTopbar = async function() {
    try {
      safeLog('🔧 INICIALIZANDO TOPBAR MANUALMENTE');
      const estado = {
        simpleLabelsBridge: !!window.SimpleLabelsBridge,
        labelStore: !!window.WPP?.whatsapp?.LabelStore,
        crmTopbarInstance: !!window.crmTopbar,
        topbarDOM: !!document.getElementById('waCrmTopbar')
      };
      console.table(estado);

      if (!window.SimpleLabelsBridge || typeof window.SimpleLabelsBridge.getLabels !== 'function') {
        throw new Error('SimpleLabelsBridge no disponible');
      }

      const etiquetas = await window.SimpleLabelsBridge.getLabels();
      safeLog(`✅ SimpleLabelsBridge: ${etiquetas?.length || 0} etiquetas detectadas`);

      let topbar = findExistingTopbar();
      if (!topbar) {
        topbar = createTopbar();
      }

      if (!window.crmTopbar) {
        window.crmTopbar = createSafeTopbarObject(topbar, etiquetas);
      } else {
        window.crmTopbar.tags = etiquetas || [];
        window.crmTopbar.topbarElement = topbar;
        window.crmTopbar.tagsContainer = topbar ? topbar.querySelector('#topbarTagsContainer') : null;
      }

      await renderEtiquetasEnTopbar(topbar, etiquetas || []);
      adjustWhatsAppLayout();

      const estadoFinal = {
        topbarCreado: !!window.crmTopbar,
        topbarInicializado: !!window.crmTopbar?.isInitialized,
        etiquetasCargadas: window.crmTopbar?.tags?.length || 0,
        topbarVisibleDOM: !!document.getElementById('waCrmTopbar')
      };
      console.table(estadoFinal);

      return { success: estadoFinal.etiquetasCargadas > 0, labels: estadoFinal.etiquetasCargadas };
    } catch (error) {
      safeError('❌ Error en inicialización manual:', error);
      return { success: false, error: error.message };
    }
  };

  safeLog('🚀 Auto-inicializador ROBUSTO cargado');
  startAutoInit();

})(); 