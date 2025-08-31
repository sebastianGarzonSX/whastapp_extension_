/**
 * SCRIPT DE DIAGNÓSTICO Y REPARACIÓN DEL TOPBAR
 * Detecta conflictos y fuerza la inicialización correcta
 */

(function() {
  'use strict';
  
  
  // Función de diagnóstico completo
  window.diagnosticarTopbar = function() {
    
    const diagnostico = {
      timestamp: new Date().toLocaleTimeString(),
      scripts: {
        crmTopbar: !!window.crmTopbar,
        crmTopbarInitialized: !!(window.crmTopbar && window.crmTopbar.isInitialized),
        debugAutoTopbar: !!window.debugAutoTopbar,
        forzarInicializacion: !!window.forzarInicializacionTopbar
      },
      dom: {
        topbarElement: !!document.getElementById('waCrmTopbar'),
        appElement: !!document.getElementById('app'),
        whatsappLoaded: !!(document.querySelector('[data-testid="chat-list"]') || 
                          document.querySelector('#main') ||
                          document.querySelector('#side'))
      },
      bridges: {
        simpleLabelsBridge: !!window.SimpleLabelsBridge,
        labelsBridgeReady: !!(window.SimpleLabelsBridge && 
                            typeof window.SimpleLabelsBridge.getLabels === 'function'),
        simpleContactsBridge: !!window.SimpleContactsBridge,
        contactsBridgeReady: !!(window.SimpleContactsBridge && window.SimpleContactsBridge.isReady()),
        wppConnected: !!(window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.LabelStore),
        contactStoreAvailable: !!(window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.ContactStore),
        indexedDBAvailable: !!window.indexedDB
      },
      url: window.location.href,
      userAgent: navigator.userAgent.substring(0, 100)
    };
    
    console.table(diagnostico.scripts);
    console.table(diagnostico.dom);
    console.table(diagnostico.bridges);
    
    // Análisis de problemas
    const problemas = [];
    
    if (!diagnostico.dom.whatsappLoaded) {
      problemas.push('❌ WhatsApp no está completamente cargado');
    }
    
    if (!diagnostico.bridges.simpleLabelsBridge) {
      problemas.push('❌ SimpleLabelsBridge no está disponible');
    }
    
    if (!diagnostico.bridges.labelsBridgeReady) {
      problemas.push('❌ SimpleLabelsBridge no está listo');
    }
    
    if (!diagnostico.scripts.crmTopbar) {
      problemas.push('❌ window.crmTopbar no existe');
    }
    
    if (!diagnostico.scripts.crmTopbarInitialized) {
      problemas.push('❌ crmTopbar no está inicializado');
    }
    
    if (!diagnostico.dom.topbarElement) {
      problemas.push('❌ Elemento DOM del topbar no existe');
    }
    
    if (problemas.length > 0) {
    } else {
    }
    
    return diagnostico;
  };
  
  // Función de reparación automática
  window.repararTopbar = async function() {
    
    try {
      // 1. Limpiar topbars duplicados
      const topbarsExistentes = document.querySelectorAll('#waCrmTopbar');
      if (topbarsExistentes.length > 1) {
        for (let i = 1; i < topbarsExistentes.length; i++) {
          topbarsExistentes[i].remove();
        }
      }
      
            // 2. Esperar SimpleLabelsBridge
      let intentos = 0;
      while (!window.SimpleLabelsBridge && intentos < 10) {
        console.log(`⏳ [REPARACIÓN] Esperando SimpleLabelsBridge... intento ${intentos + 1}`);
        await new Promise(resolve => setTimeout(resolve, 500));
        intentos++;
      }
      
      if (!window.SimpleLabelsBridge) {
        console.error('❌ [REPARACIÓN] SimpleLabelsBridge no disponible después de 10 intentos');
        return false;
      }
      
      // 3. Obtener etiquetas
      console.log('📦 [REPARACIÓN] Obteniendo etiquetas...');
      const etiquetas = await window.SimpleLabelsBridge.getLabels();
      
      if (!etiquetas || etiquetas.length === 0) {
        console.warn('⚠️ [REPARACIÓN] No se encontraron etiquetas');
      }
      
      // 4. Crear o reparar topbar
      let topbarElement = document.getElementById('waCrmTopbar');
      
      if (!topbarElement) {
        topbarElement = crearTopbarReparacion(etiquetas);
      } else {
        actualizarTopbarReparacion(topbarElement, etiquetas);
      }
      
      // 5. Crear objeto global limpio
      window.crmTopbar = {
        isInitialized: true,
        tags: etiquetas || [],
        topbarElement: topbarElement,
        lastRepair: new Date().toLocaleTimeString(),
        
        refresh: async function() {
          const newLabels = await window.SimpleLabelsBridge.getLabels();
          this.tags = newLabels || [];
          actualizarTopbarReparacion(this.topbarElement, this.tags);
        }
      };
      
      // 6. Ajustar layout
      const app = document.getElementById('app');
      if (app) {
        app.style.marginTop = '50px';
        app.style.transition = 'margin-top 0.3s ease';
      }
      
      return true;
      
    } catch (error) {
      console.error('❌ [REPARACIÓN] Error durante la reparación:', error);
      return false;
    }
  };
  
  // Función auxiliar para crear topbar
  function crearTopbarReparacion(etiquetas) {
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
          ">${etiquetas?.length || 0}</span>
        </div>
        <div id="topbarTagsContainer" style="
          display: flex; gap: 8px; flex: 1; overflow-x: auto;
          scrollbar-width: thin;
        "></div>
        <div style="color: rgba(255,255,255,0.8); font-size: 10px; margin-left: 12px;">
          🔧 Reparado
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('afterbegin', topbarHTML);
    const topbarElement = document.getElementById('waCrmTopbar');
    
    actualizarTopbarReparacion(topbarElement, etiquetas);
    return topbarElement;
  }
  
  // Función auxiliar para actualizar topbar
  function actualizarTopbarReparacion(topbarElement, etiquetas) {
    const container = topbarElement.querySelector('#topbarTagsContainer');
    const countElement = topbarElement.querySelector('#topbarTagCount');
    
    if (!container) return;
    
    // Limpiar y actualizar contador
    container.innerHTML = '';
    if (countElement) {
      countElement.textContent = etiquetas?.length || 0;
    }
    
    // Renderizar etiquetas
    if (etiquetas && etiquetas.length > 0) {
      etiquetas.forEach((etiqueta) => {
        const tagElement = document.createElement('div');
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
        `;
        
        tagElement.innerHTML = `
          <span style="
            width: 8px; 
            height: 8px; 
            border-radius: 50%; 
            background: ${etiqueta.color || '#00a884'};
          "></span>
          <span>${etiqueta.name || 'Sin nombre'}</span>
        `;
        
        tagElement.addEventListener('click', () => {
          if (window.SimpleLabelsBridge && 
              window.SimpleLabelsBridge.applyLabelFilter) {
            window.SimpleLabelsBridge.applyLabelFilter(etiqueta.name);
          }
        });
        
        container.appendChild(tagElement);
      });
    }
  }
  
  // Función de test para contactos
  window.testearContactos = async function() {
    
    try {
      if (!window.SimpleContactsBridge) {
        console.error('❌ SimpleContactsBridge no disponible');
        return { error: 'SimpleContactsBridge no disponible' };
      }
      
      const testResult = await window.SimpleContactsBridge.testContactsBridge();
      
      // Test adicional de clasificación
      if (window.SimpleContactsBridge.getContactsClassified) {
        const classified = await window.SimpleContactsBridge.getContactsClassified();
        console.table(Object.keys(classified).map(key => ({
          estado: key,
          cantidad: classified[key].length
        })));
      }
      
      return testResult;
      
    } catch (error) {
      console.error('❌ [TEST-CONTACTOS] Error en test:', error);
      return { error: error.message };
    }
  };

  // Función específica para probar IndexedDB de WhatsApp
  window.testearIndexedDB = async function() {
    
    try {
      if (!window.indexedDB) {
        return { error: 'IndexedDB no disponible en el navegador' };
      }
      
      // Intentar abrir la base de datos de WhatsApp
      const dbName = "model-storage";
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      
      // Verificar las colecciones disponibles
      const objectStoreNames = Array.from(db.objectStoreNames);
      
      // Probar acceso a contactos
      const contactsResult = await new Promise((resolve, reject) => {
        const transaction = db.transaction(['contact'], 'readonly');
        const store = transaction.objectStore('contact');
        const request = store.getAll();
        
        request.onsuccess = () => {
          const contacts = request.result;
          resolve({
            collection: 'contact',
            count: contacts.length,
            sample: contacts.slice(0, 3).map(c => ({
              id: c.id,
              name: c.name || c.pushname || 'Sin nombre',
              hasPhone: !!(c.phoneNumber || c.id)
            }))
          });
        };
        request.onerror = () => reject(request.error);
      });

      // Devolver un resumen de la base de datos y contactos
      return {
        database: dbName,
        collections: objectStoreNames,
        contacts: contactsResult,
        success: true
      };
      
    } catch (error) {
      console.error('❌ [TEST-INDEXEDDB] Error:', error);
      return { error: error.message };
    }
  };

  // Auto-diagnóstico al cargar
  setTimeout(() => {
    window.diagnosticarTopbar();
    
    // Test de contactos e IndexedDB también
    setTimeout(() => {
      if (window.SimpleContactsBridge) {
        window.testearContactos();
      }
      
      setTimeout(() => {
        window.testearIndexedDB();
      }, 1000);
    }, 2000);
  }, 3000);
  
  // Función de test completo del sistema
  window.testCompleto = async function() {
    
    const results = {};
    
    try {
      // 1. Diagnóstico general
      results.diagnostico = window.diagnosticarTopbar();
      
      // 2. Test de IndexedDB
      results.indexedDB = await window.testearIndexedDB();
      
      // 3. Test de contactos
      results.contactos = await window.testearContactos();
      
      // 4. Resumen final
      
      const etiquetasFuncionan = results.diagnostico?.bridges?.labelsBridgeReady;
      const indexedDBFunciona = results.indexedDB?.success;
      const contactosFuncionan = results.contactos?.totalContacts > 0;
      
      
      if (etiquetasFuncionan && indexedDBFunciona && contactosFuncionan) {
      } else {
      }
      
      
      return {
        success: etiquetasFuncionan && indexedDBFunciona && contactosFuncionan,
        details: results
      };
      
    } catch (error) {
      console.error('❌ [TEST-COMPLETO] Error:', error);
      return { error: error.message };
    }
  };

  
})(); 