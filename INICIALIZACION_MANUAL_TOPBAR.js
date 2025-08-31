/**
 * INICIALIZACIÓN MANUAL COMPLETA DEL TOPBAR
 * Copia y pega este código en la consola del navegador
 */

(async function inicializacionManualTopbar() {

  try {
    // Paso 1: Verificar estado actual
    const estado = {
      simpleLabelsBridge: !!window.SimpleLabelsBridge,
      labelStore: !!window.WPP?.whatsapp?.LabelStore,
      crmTopbarClass: typeof CRMTopbar !== 'undefined',
      crmTopbarInstance: !!window.crmTopbar,
      topbarDOM: !!document.getElementById('waCrmTopbar')
    };
    
    console.table(estado);

    // Paso 2: Cargar topbar.js si no está disponible
    if (typeof CRMTopbar === 'undefined') {
      
      try {
        // Cargar el script del topbar
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('topbar.js');
        
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
        
        
        // Esperar un poco para que se ejecute
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (e) {
        console.error('❌ Error cargando topbar.js:', e);
      }
    }

    // Paso 3: Verificar que SimpleLabelsBridge funciona
    console.log('3️⃣ Verificando SimpleLabelsBridge...');
    if (!window.SimpleLabelsBridge) {
      throw new Error('SimpleLabelsBridge no disponible');
    }

    const testLabels = await window.SimpleLabelsBridge.getLabels();
    console.log(`✅ SimpleLabelsBridge: ${testLabels.length} etiquetas detectadas`);
    console.log(`📋 Etiquetas: ${testLabels.map(l => l.name).join(', ')}`);

    // Paso 4: Crear topbar si no existe
    if (!window.crmTopbar) {
      
      if (typeof CRMTopbar !== 'undefined') {
        // Usar la clase existente
        window.crmTopbar = new CRMTopbar();
        await window.crmTopbar.init();
      } else {
        // Crear topbar minimalista manual
        await crearTopbarManual(testLabels);
      }
    }

    // Paso 5: Verificar resultado final
    const estadoFinal = {
      topbarCreado: !!window.crmTopbar,
      topbarInicializado: window.crmTopbar?.isInitialized || false,
      etiquetasCargadas: window.crmTopbar?.tags?.length || 0,
      topbarVisibleDOM: !!document.getElementById('waCrmTopbar')
    };
    
    console.table(estadoFinal);

    if (estadoFinal.etiquetasCargadas > 0) {
      console.log('🎉 ¡ÉXITO! Topbar inicializado con etiquetas');
      console.log(`🏷️ ${estadoFinal.etiquetasCargadas} etiquetas en el topbar`);
      return { success: true, labels: estadoFinal.etiquetasCargadas };
    } else {
      console.log('⚠️ Topbar creado pero sin etiquetas');
      return { success: false, error: 'Sin etiquetas' };
    }

  } catch (error) {
    console.error('❌ Error en inicialización manual:', error);
    return { success: false, error: error.message };
  }

  // Función auxiliar para crear topbar minimalista
  async function crearTopbarManual(etiquetas) {
    
    // Crear HTML del topbar
    const topbarHTML = `
      <div id="waCrmTopbar" style="
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 50px;
        background: linear-gradient(135deg, #00a884 0%, #00926d 100%);
        z-index: 999999;
        display: flex;
        align-items: center;
        padding: 0 16px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      ">
        <div style="color: white; font-weight: 600; margin-right: 16px;">
          🏷️ Etiquetas
        </div>
        <div id="topbarTagsContainer" style="
          display: flex;
          gap: 8px;
          flex: 1;
          overflow-x: auto;
        ">
          <!-- Etiquetas se insertan aquí -->
        </div>
      </div>
    `;

    // Insertar en DOM
    document.body.insertAdjacentHTML('afterbegin', topbarHTML);

    // Ajustar margen de WhatsApp
    const app = document.getElementById('app');
    if (app) {
      app.style.marginTop = '50px';
    }

    // Crear objeto topbar minimalista
    window.crmTopbar = {
      isInitialized: true,
      tags: etiquetas,
      tagsContainer: document.getElementById('topbarTagsContainer'),
      
      renderTags() {
        if (!this.tagsContainer) return;
        
        this.tagsContainer.innerHTML = '';
        
        this.tags.forEach(tag => {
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
              background: ${tag.color};
            "></span>
            ${tag.name}
          `;
          
          tagElement.addEventListener('mouseenter', () => {
            tagElement.style.background = 'white';
            tagElement.style.transform = 'translateY(-1px)';
          });
          
          tagElement.addEventListener('mouseleave', () => {
            tagElement.style.background = 'rgba(255,255,255,0.9)';
            tagElement.style.transform = 'translateY(0)';
          });
          
          this.tagsContainer.appendChild(tagElement);
        });
      },
      
      testTopbarLabels() {
        return { tags: this.tags.length, visible: !!this.tagsContainer };
      }
    };

    // Renderizar etiquetas
    window.crmTopbar.renderTags();
    console.log(`✅ ${window.crmTopbar.tags.length} etiquetas en topbar`);
    
    return window.crmTopbar;
  }
})(); 