/**
 * Simple Labels Bridge - Bridge simplificado usando solo LabelStore
 * Versión optimizada que usa únicamente el método que funciona
 */

(function() {
  'use strict';

  // Logger simple
  const log = (...args) => console.log('[SimpleLabelsBridge]', ...args);
  const warn = (...args) => console.warn('[SimpleLabelsBridge]', ...args);
  const error = (...args) => console.error('[SimpleLabelsBridge]', ...args);

  // Estado de inicialización
  let isWAJSReady = false;
  let isInitializing = false;

  // Configuración
  const CONFIG = {
    colors: {
      default: '#00a884',
      fallback: '#3b82f6'
    },
    timeouts: {
      waReady: 30000, // 30 segundos para esperar WA-JS
      clickDelay: 100
    }
  };

  /**
   * Inyectar WA-JS desde node_modules (método correcto según README)
   */
  function injectWAJS() {
    return new Promise((resolve, reject) => {
      try {
        // Si WPP ya está disponible, no inyectar de nuevo
        if (window.WPP && typeof window.WPP.webpack === 'object') {
          log('WA-JS ya está disponible');
          resolve(true);
          return;
        }

        // Evitar inyección múltiple
        if (isInitializing) {
          warn('WA-JS ya se está inicializando');
          return;
        }
        
        if (document.getElementById('__wa_js_injected__')) {
          warn('WA-JS ya fue inyectado');
          return;
        }

        isInitializing = true;
        log('Inyectando WA-JS desde node_modules...');

        // Función para inyectar una vez que tengamos la URL
        const performInjection = (waJSUrl) => {
          const script = document.createElement('script');
          script.id = '__wa_js_injected__';
          script.type = 'text/javascript';
          script.src = waJSUrl;
        
          script.onload = () => {
            log('WA-JS script cargado, esperando inicialización...');
            
            // Usar el patrón oficial del README
            if (window.WPP && window.WPP.webpack) {
              window.WPP.webpack.onReady(() => {
                log('✅ WA-JS está listo!');
                isWAJSReady = true;
                isInitializing = false;
                resolve(true);
              });
            } else {
              // Fallback: esperar hasta que WPP esté disponible
              const checkWPP = () => {
                if (window.WPP && window.WPP.isReady) {
                  log('✅ WA-JS está listo (fallback)!');
                  isWAJSReady = true;
                  isInitializing = false;
                  resolve(true);
                } else {
                  setTimeout(checkWPP, 500);
                }
              };
              setTimeout(checkWPP, 1000);
            }
          };

          script.onerror = (err) => {
            error('Error cargando WA-JS:', err);
            isInitializing = false;
            reject(err);
          };

          (document.head || document.documentElement).appendChild(script);
        };

        // Función para obtener URL del helper usando métodos compatibles con CSP
        const getWAJSUrlFromHelper = () => {
          // Método 1: Leer desde DOM data attributes
          const helperData = document.getElementById('__wajs_helper_data__');
          if (helperData && helperData.getAttribute('data-wajs-url')) {
            const url = helperData.getAttribute('data-wajs-url');
            log('✅ URL obtenida desde DOM data attributes:', url);
            return url;
          }
          
          // Método 2: Leer desde localStorage
          try {
            const helperInfo = localStorage.getItem('__wajs_helper_info__');
            if (helperInfo) {
              const parsed = JSON.parse(helperInfo);
              if (parsed.url && parsed.ready) {
                log('✅ URL obtenida desde localStorage:', parsed.url);
                return parsed.url;
              }
            }
          } catch (e) {
            warn('Error leyendo localStorage:', e);
          }
          
          return null;
        };

        // Verificar si ya tenemos la URL disponible
        let waJSUrl = getWAJSUrlFromHelper();
        
        if (waJSUrl) {
          log('URL de WA-JS ya disponible:', waJSUrl);
          performInjection(waJSUrl);
        } else {
          // Esperar a que el helper nos pase la URL via postMessage
          log('Esperando URL de WA-JS del helper...');
          
          const messageListener = (event) => {
            if (event.data && 
                event.data.type === 'WAJS_URL_READY' && 
                event.data.source === 'bridge-helper' &&
                event.data.url) {
              
              log('✅ URL de WA-JS recibida via postMessage:', event.data.url);
              window.removeEventListener('message', messageListener);
              performInjection(event.data.url);
            }
          };
          
          window.addEventListener('message', messageListener);
          
          // Verificar periódicamente si la URL aparece en DOM o localStorage
          let checkAttempts = 0;
          const maxCheckAttempts = 20; // 10 segundos
          
          const periodicCheck = () => {
            checkAttempts++;
            waJSUrl = getWAJSUrlFromHelper();
            
            if (waJSUrl) {
              log('✅ URL encontrada en check periódico:', waJSUrl);
              window.removeEventListener('message', messageListener);
              performInjection(waJSUrl);
              return;
            }
            
            if (checkAttempts < maxCheckAttempts) {
              setTimeout(periodicCheck, 500);
            } else {
              log('⚠️ Timeout esperando URL del helper, usando fallback...');
              window.removeEventListener('message', messageListener);
              isInitializing = false;
              reject(new Error('Timeout esperando URL de WA-JS del helper'));
            }
          };
          
          // Iniciar verificación periódica después de un breve delay
          setTimeout(periodicCheck, 500);
        }
        
      } catch (e) {
        error('Error inyectando WA-JS:', e);
        isInitializing = false;
        reject(e);
      }
    });
  }

  /**
   * Esperar a que WA-JS esté completamente listo
   */
  function waitForWAJS(timeoutMs = CONFIG.timeouts.waReady) {
    return new Promise((resolve, reject) => {
      if (isWAJSReady && window.WPP && window.WPP.isReady) {
        resolve(window.WPP);
        return;
      }

      let attempts = 0;
      const maxAttempts = Math.floor(timeoutMs / 500);

      const check = () => {
        attempts++;
        
        if (window.WPP && window.WPP.isReady) {
          log(`WA-JS listo después de ${attempts} intentos`);
          isWAJSReady = true;
          resolve(window.WPP);
          return;
        }

        if (attempts >= maxAttempts) {
          warn(`WA-JS no se inicializó después de ${timeoutMs}ms`);
          reject(new Error('WA-JS timeout'));
          return;
        }

        setTimeout(check, 500);
      };

      check();
    });
  }

  /**
   * Normalizar color a formato hexadecimal
   */
  function normalizeColor(color) {
    if (!color) return CONFIG.colors.default;
    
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
        return CONFIG.colors.fallback;
      }
    }
    
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color;
      return ctx.fillStyle;
    } catch (e) {
      return CONFIG.colors.fallback;
    }
  }

  /**
   * Obtener todas las etiquetas disponibles usando el API oficial de WA‑JS.
   * Si falla o no hay resultados, intenta el acceso directo a LabelStore como
   * mecanismo de compatibilidad. Devuelve un arreglo de objetos con las
   * propiedades id, name, color y hexColor.
   */
  async function getLabels() {
    try {
      // Asegurarse de que WA‑JS esté inyectado y listo
      await injectWAJS().catch(() => {});
      await waitForWAJS().catch(() => {});

      const labels = [];
      // Intentar usar el API público de etiquetas
      try {
        if (window.WPP?.labels?.getAllLabels) {
          const apiLabels = await window.WPP.labels.getAllLabels();
          if (Array.isArray(apiLabels) && apiLabels.length > 0) {
            apiLabels.forEach(lbl => {
              labels.push({
                id: lbl.id,
                name: lbl.name || lbl.displayName || '',
                color: normalizeColor(lbl.hexColor || lbl.color),
                hexColor: normalizeColor(lbl.hexColor || lbl.color),
                source: 'wajs'
              });
            });
            log(`✅ ${labels.length} etiquetas obtenidas via WA‑JS`);
            return labels.sort((a, b) => a.name.localeCompare(b.name));
          }
        }
      } catch (apiError) {
        warn('⚠️ Error usando WPP.labels.getAllLabels:', apiError);
      }

      // Fallback: usar LabelStore directamente
      log('📦 Obteniendo etiquetas usando LabelStore directo...');
      if (window.WPP?.whatsapp?.LabelStore) {
        try {
          const labelStore = window.WPP.whatsapp.LabelStore;
          if (labelStore.getModelsArray) {
            const labelModels = labelStore.getModelsArray();
            if (labelModels && labelModels.length > 0) {
              for (const label of labelModels) {
                labels.push({
                  id: label.id || `labelstore_${Date.now()}_${Math.random()}`,
                  name: label.name || label.displayName || '',
                  color: normalizeColor(label.hexColor || label.color),
                  hexColor: normalizeColor(label.hexColor || label.color),
                  source: 'labelstore'
                });
              }
              log(`✅ ${labels.length} etiquetas obtenidas directamente desde LabelStore`);
              return labels.sort((a, b) => a.name.localeCompare(b.name));
            }
            log('⚠️ LabelStore.getModelsArray() está vacío');
          } else {
            warn('⚠️ LabelStore.getModelsArray no está disponible');
          }
        } catch (storeError) {
          warn('❌ Error accediendo LabelStore directamente:', storeError);
        }
      } else {
        warn('⚠️ LabelStore no disponible');
      }

      if (labels.length === 0) {
        warn('❌ No se pudieron obtener etiquetas');
      }
      return labels;
    } catch (e) {
      error('❌ Error crítico en getLabels:', e);
      return [];
    }
  }

  /**
   * Obtener las etiquetas asociadas a un contacto o chat específico.
   * Utiliza el API público de WA‑JS para recuperar el chat y las etiquetas.
   * Devuelve un arreglo de objetos de etiqueta como los devueltos por getLabels().
   * @param {string} contactId - Identificador del chat (ej. "5511999999999@c.us").
   */
  async function getContactLabels(contactId) {
    try {
      if (!contactId) return [];
      // Asegurarse de que WA‑JS esté listo y obtener la lista global de etiquetas
      await injectWAJS().catch(() => {});
      await waitForWAJS().catch(() => {});
      const allLabels = await getLabels();
      // Crear mapa para búsqueda rápida
      const labelMap = {};
      allLabels.forEach(l => { labelMap[l.id] = l; });

      // Obtener el chat
      let chat = null;
      if (window.WPP?.chat?.get) {
        try {
          chat = await window.WPP.chat.get(contactId);
        } catch (getErr) {
          // fallback to list
          chat = null;
        }
      }
      if (!chat && window.WPP?.chat?.find) {
        try {
          chat = await window.WPP.chat.find(contactId);
        } catch (findErr) {
          chat = null;
        }
      }
      if (!chat && window.WPP?.chat?.list) {
        try {
          const chats = await window.WPP.chat.list({ onlyWithLabels: false });
          chat = chats.find(c => (c?.id?._serialized || c?.id) === contactId);
        } catch (listErr) {
          chat = null;
        }
      }
      if (chat && Array.isArray(chat.labels) && chat.labels.length > 0) {
        // Mapear IDs a etiquetas
        return chat.labels.map(lid => labelMap[lid]).filter(Boolean);
      }
      return [];
    } catch (err) {
      warn('⚠️ Error obteniendo etiquetas para contacto:', err);
      return [];
    }
  }

  /**
   * Aplicar filtro de etiqueta usando WA-JS si está disponible
   */
  async function applyLabelFilter(labelName) {
    try {
      log(`📌 Aplicando filtro de etiqueta: "${labelName}"`);
      
      if (isWAJSReady && window.WPP) {
        // Intentar usar WA-JS para aplicar filtro
        if (window.WPP.chat && typeof window.WPP.chat.setFilter === 'function') {
          try {
            await window.WPP.chat.setFilter({ label: labelName });
            log(`✅ Filtro aplicado via WA-JS: ${labelName}`);
            return true;
          } catch (filterError) {
            warn('Error aplicando filtro via WA-JS:', filterError);
          }
        }
      }

      // Fallback: método DOM básico
      return await applyLabelFilterDOM(labelName);
    } catch (e) {
      error('Error aplicando filtro:', e);
      return false;
    }
  }

  /**
   * Método DOM para aplicar filtro (fallback)
   */
  async function applyLabelFilterDOM(labelName) {
    try {
      // Buscar botón de etiquetas en filtros
      const filtersContainer = document.querySelector('[aria-label="chat-list-filters"]') || 
                              document.querySelector('#side [role="tablist"]');
      
      if (!filtersContainer) return false;

      const buttons = Array.from(filtersContainer.querySelectorAll('button'));
      const labelButton = buttons.find(btn => {
        const text = (btn.textContent || '').trim().toLowerCase();
        return text.includes(labelName.toLowerCase());
      });

      if (labelButton) {
        labelButton.click();
        await new Promise(resolve => setTimeout(resolve, 500));
        return true;
      }

      return false;
    } catch (e) {
      error('Error en filtro DOM:', e);
      return false;
    }
  }

  // =============== API PÚBLICA ===============
  window.SimpleLabelsBridge = {
    // Función principal
    getLabels,
    // Obtener etiquetas de un contacto especificado
    getContactLabels,
    
    // Métodos de control
    injectWAJS,
    waitForWAJS,
    
    // Filtros
    applyLabelFilter,
    applyLabelFilterDOM,
    
    // Utilidades
    normalizeColor,
    CONFIG,
    
    // Estado
    get isReady() {
      return isWAJSReady && window.WPP && window.WPP.isReady;
    },
    
    get isWAJSReady() {
      return isWAJSReady;
    }
  };

  // =============== DIAGNÓSTICO SIMPLIFICADO ===============
  
  /**
   * Función de diagnóstico específica para LabelStore
   */
  window.diagnosticarEtiquetas = async function() {
    
    const diagnostico = {
      waJSReady: false,
      labelStoreDisponible: false,
      etiquetasEncontradas: [],
      errores: []
    };
    
    try {
      // 1. Verificar estado de WA-JS
      diagnostico.waJSReady = !!(window.WPP && window.WPP.isReady);
      
      // 2. Probar LabelStore específicamente
      
       if (window.WPP?.whatsapp?.LabelStore) {
         try {
           const labelStore = window.WPP.whatsapp.LabelStore;
           const labelModels = labelStore.getModelsArray ? labelStore.getModelsArray() : [];
          diagnostico.labelStoreDisponible = true;
          diagnostico.etiquetasEncontradas = labelModels.map(l => ({
            id: l.id,
            name: l.name || l.displayName,
            color: l.hexColor || l.color
          }));
         } catch (e) {
          diagnostico.errores.push(e.message);
         }
       } else {
       }
      
      // 3. Sugerencias
      if (!diagnostico.waJSReady) {
      }
      
      if (!diagnostico.labelStoreDisponible) {
      }
      
      if (diagnostico.etiquetasEncontradas.length === 0) {
      } else {
      }
      
      return diagnostico;
      
    } catch (error) {
      console.error('❌ Error en diagnóstico:', error);
      diagnostico.errores.push(error.message);
      return diagnostico;
    }
  };

  // =============== LISTENERS Y TESTING ===============
  
  // Listener para mensajes
  window.addEventListener('message', (event) => {
    try {
      if (!event || event.source !== window) return;
      
      const { type } = event.data || {};
      if (type === 'SIMPLE_LABELS_GET') {
        getLabels().then(labels => {
          window.postMessage({
            type: 'SIMPLE_LABELS_RESPONSE',
            payload: labels
          }, '*');
        }).catch(error => {
          window.postMessage({
            type: 'SIMPLE_LABELS_RESPONSE',
            payload: [],
            error: error.message
          }, '*');
        });
      }
    } catch (e) {
      error('Error en listener de mensajes:', e);
    }
  });

  // Testing simplificado
  window.testWAJS = async function() {
    
    try {
      
      if (!isWAJSReady) {
        await injectWAJS();
        await waitForWAJS();
      }
      
      
      const labels = await getLabels();
      console.table(labels);
      
      
      return {
        waReady: isWAJSReady,
        labelStoreAvailable: !!window.WPP?.whatsapp?.LabelStore,
        labelsCount: labels.length,
        labels: labels
      };
      
    } catch (e) {
      console.error('❌ ERROR en test:', e);
      return { error: e.message };
    }
  };

  // Testing simplificado
  window.testLabels = async function() {
    const result = await window.testWAJS();
    return result.labels || [];
  };

  // Testing rápido para debugging
  window.testLabelStoreAccess = async function() {
    
    const results = {
      timestamp: new Date().toISOString(),
      directAccess: { status: 'fail', labels: [], error: null },
      getLabelsMethod: { status: 'fail', labels: [], error: null }
    };
    
    // Test 1: Acceso directo (como el diagnóstico)
    try {
      if (window.WPP?.whatsapp?.LabelStore) {
        const labelStore = window.WPP.whatsapp.LabelStore;
        const labelModels = labelStore.getModelsArray ? labelStore.getModelsArray() : [];
        
        results.directAccess.status = 'success';
        results.directAccess.labels = labelModels.map(l => ({
          id: l.id,
          name: l.name || l.displayName,
          color: l.hexColor || l.color
        }));
        
      } else {
        results.directAccess.error = 'LabelStore no disponible';
      }
    } catch (e) {
      results.directAccess.error = e.message;
    }
    
    // Test 2: Método getLabels() del bridge
    try {
      if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getLabels === 'function') {
        const bridgeLabels = await window.SimpleLabelsBridge.getLabels();
        
        results.getLabelsMethod.status = 'success';
        results.getLabelsMethod.labels = bridgeLabels || [];
        
        if (bridgeLabels && bridgeLabels.length > 0) {
        }
      } else {
        results.getLabelsMethod.error = 'SimpleLabelsBridge.getLabels no disponible';
      }
    } catch (e) {
      results.getLabelsMethod.error = e.message;
    }
    
    // Comparación y diagnóstico
    
    const directCount = results.directAccess.labels.length;
    const getLabelsCount = results.getLabelsMethod.labels.length;
    
    if (directCount > 0 && getLabelsCount > 0) {
    } else if (directCount > 0 && getLabelsCount === 0) {
    } else if (directCount === 0 && getLabelsCount > 0) {
    } else {
    }
    
    // Recomendaciones
    if (directCount > 0) {
      if (getLabelsCount === 0) {
      }
    } else {
    }
    
    console.table({
      'Acceso Directo': {
        Estado: results.directAccess.status,
        Etiquetas: directCount,
        Error: results.directAccess.error || 'Ninguno'
      },
      'getLabels()': {
        Estado: results.getLabelsMethod.status, 
        Etiquetas: getLabelsCount,
        Error: results.getLabelsMethod.error || 'Ninguno'
      }
    });
    
    return results;
  };

  // Verificación de estado
  window.checkWAJSBridge = function() {
    const status = {
      bridgeLoaded: !!window.SimpleLabelsBridge,
      waJSReady: isWAJSReady,
      labelStoreAvailable: !!window.WPP?.whatsapp?.LabelStore,
      whatsappDetected: !!(document.querySelector('[data-testid="chat-list"]') || 
                          document.querySelector('#main') ||
                          document.querySelector('#side'))
    };
    
    return status;
  };

  // =============== AUTO-INICIALIZACIÓN ===============
  
  async function autoInit() {
    try {
      log('🚀 Iniciando auto-inicialización LabelStore Bridge...');
      
      // Esperar un poco para que WhatsApp termine de cargar
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Verificar que estemos en WhatsApp
      const isWhatsApp = !!(document.querySelector('[data-testid="chat-list"]') || 
                           document.querySelector('#main') ||
                           document.querySelector('#side'));
      
      if (!isWhatsApp) {
        warn('No se detectó WhatsApp Web, esperando...');
        setTimeout(autoInit, 3000);
        return;
      }
      
      // Inicializar WA-JS
      await injectWAJS();
      
      log('✅ Simple Labels Bridge con LabelStore listo');
      window.dispatchEvent(new CustomEvent('SimpleLabelsBridgeReady'));
      
    } catch (e) {
      warn('Error en auto-inicialización:', e);
      // Intentar de nuevo en 5 segundos
      setTimeout(autoInit, 5000);
    }
  }

  // Iniciar cuando el DOM esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    // Pequeño delay para asegurar que todo esté cargado
    setTimeout(autoInit, 1000);
  }
   
})(); 