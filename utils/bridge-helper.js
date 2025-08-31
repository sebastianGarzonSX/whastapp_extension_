/**
 * Bridge Helper - Content Script que pasa recursos a MAIN world
 * Se ejecuta en contexto normal de extensión con acceso a chrome APIs
 */

(function() {
  'use strict';


  // Obtener URL del archivo WA-JS usando chrome.runtime.getURL
  const waJSUrl = chrome.runtime.getURL('node_modules/@wppconnect/wa-js/dist/wppconnect-wa.js');
  

  // Función para enviar la URL al MAIN world (método compatible con CSP)
  function sendWAJSUrlToMainWorld() {
    try {
      
      // Método 1: Usar el DOM con atributos de datos
      const helperData = document.createElement('div');
      helperData.id = '__wajs_helper_data__';
      helperData.style.display = 'none';
      helperData.setAttribute('data-wajs-url', waJSUrl);
      helperData.setAttribute('data-helper-ready', 'true');
      helperData.setAttribute('data-timestamp', new Date().toISOString());
      
      document.documentElement.appendChild(helperData);
      
      // Método 1.5: Establecer variable global para compatibilidad con tests
      try {
        window.__WAJS_URL__ = waJSUrl;
        window.__WAJS_HELPER_READY__ = true;
      } catch (globalError) {
      }
      
      // Método 2: Usar window.postMessage para comunicación
      setTimeout(() => {
        window.postMessage({
          type: 'WAJS_URL_READY',
          url: waJSUrl,
          source: 'bridge-helper',
          timestamp: new Date().toISOString()
        }, '*');
        
      }, 100);
      
      // Método 3: Usar localStorage como fallback
      try {
        const helperInfo = {
          url: waJSUrl,
          ready: true,
          timestamp: new Date().toISOString()
        };
        localStorage.setItem('__wajs_helper_info__', JSON.stringify(helperInfo));
      } catch (storageError) {
      }
      
      return true;
      
    } catch (error) {
      console.error('[BridgeHelper] ❌ Error enviando URL a MAIN world:', error);
      return false;
    }
  }

  // Función para intentar enviar la URL de forma persistente
  function tryInjectUrl() {
    
    const success = sendWAJSUrlToMainWorld();
    if (success) {
      return true;
    }
    return false;
  }

  // Estrategia multi-fase para inyección
  let injectionAttempts = 0;
  const maxAttempts = 10;

  function attemptInjection() {
    injectionAttempts++;
    
    if (injectionAttempts > maxAttempts) {
      console.error('[BridgeHelper] ❌ Máximo de intentos alcanzado');
      return;
    }

    
    if (tryInjectUrl()) {
      return;
    }

    // Reintentar en intervalos crecientes
    const delay = Math.min(100 * injectionAttempts, 1000);
    setTimeout(attemptInjection, delay);
  }

  // Iniciar inyección inmediatamente
  attemptInjection();

  // También intentar en eventos del DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attemptInjection);
  }

  // Backup: intentar cuando el documento esté completamente cargado
  window.addEventListener('load', attemptInjection);

  // Verificar periódicamente si necesitamos reinyectar
  const periodicCheck = () => {
    if (!window.__WAJS_HELPER_READY__) {
      attemptInjection();
    }
  };

  // Checks periódicos durante los primeros 10 segundos
  setTimeout(periodicCheck, 2000);
  setTimeout(periodicCheck, 5000);
  setTimeout(periodicCheck, 8000);

})(); 