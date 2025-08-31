/**
 * ENHANCED KANBAN INTEGRATION - VERSIÓN SIMPLE Y ROBUSTA
 * Script que se ejecuta inmediatamente y expone funciones globales
 */

// ==================== FUNCIONES PRINCIPALES ====================

/**
 * Abrir modal del kanban mejorado
 */
function openEnhancedKanbanModal() {
    try {
        
        // Remover modal existente
        const existingModal = document.getElementById('enhancedKanbanModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Crear modal fullscreen
        const modal = document.createElement('div');
        modal.id = 'enhancedKanbanModal';
        modal.style.cssText = `
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: #0f172a !important;
            z-index: 999999 !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
        `;
        
        modal.innerHTML = `
            <div id="enhancedKanbanContainer" style="
                width: 100% !important;
                height: 100% !important;
                display: flex !important;
                flex-direction: column !important;
                background: #0f172a !important;
                color: #e2e8f0 !important;
                overflow: hidden !important;
            ">
                <div style="
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    height: 100%;
                    text-align: center;
                    padding: 40px;
                ">
                    <div style="font-size: 64px; margin-bottom: 24px;">🚀</div>
                    <h2 style="color: #f8fafc; margin-bottom: 16px; font-size: 24px;">
                        CRM Kanban Mejorado
                    </h2>
                    <p style="color: #94a3b8; margin-bottom: 24px; max-width: 600px; line-height: 1.6;">
                        Cargando sistema avanzado con drag & drop, recordatorios y notas...
                    </p>
                    <div style="
                        width: 40px;
                        height: 40px;
                        border: 4px solid rgba(255,255,255,0.3);
                        border-top: 4px solid white;
                        border-radius: 50%;
                        animation: spin 1s linear infinite;
                        margin-bottom: 20px;
                    "></div>
                    <button onclick="document.getElementById('enhancedKanbanModal').remove()" style="
                        background: #6b7280;
                        color: white;
                        border: none;
                        padding: 12px 24px;
                        border-radius: 8px;
                        cursor: pointer;
                        font-size: 14px;
                    ">✕ Cerrar</button>
                </div>
            </div>
        `;
        
        // Añadir CSS para animación
        if (!document.getElementById('kanban-spinner-css')) {
            const css = document.createElement('style');
            css.id = 'kanban-spinner-css';
            css.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(css);
        }
        
        document.body.appendChild(modal);
        
        // Inicializar el kanban después de un breve delay
        setTimeout(() => {
            initializeKanbanInModal();
        }, 1000);
        
    } catch (error) {
        console.error('[Integration] ❌ Error abriendo modal:', error);
        alert('Error abriendo CRM Kanban: ' + error.message);
    }
}

/**
 * Inicializar kanban en el modal
 */
async function initializeKanbanInModal() {
    try {
        
        const container = document.getElementById('enhancedKanbanContainer');
        if (!container) {
            throw new Error('Contenedor no encontrado');
        }
        
        // Verificar si las clases del kanban están disponibles
        if (typeof window.EnhancedKanbanCRM === 'undefined') {
            await loadKanbanClasses();
        }
        
        // Esperar a que esté disponible
        let attempts = 0;
        while (typeof window.EnhancedKanbanCRM === 'undefined' && attempts < 20) {
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }
        
        if (typeof window.EnhancedKanbanCRM !== 'undefined') {
            // Inicializar con la clase real
            if (!window.enhancedKanban) {
                window.enhancedKanban = new window.EnhancedKanbanCRM();
            }
            
            // Esperar a que esté inicializado
            let initAttempts = 0;
            while (!window.enhancedKanban.isInitialized && initAttempts < 30) {
                await new Promise(resolve => setTimeout(resolve, 200));
                initAttempts++;
            }
            
            if (window.enhancedKanban.isInitialized) {
                await window.enhancedKanban.renderEnhancedKanban('enhancedKanbanContainer');
            } else {
                throw new Error('Timeout en inicialización del kanban');
            }
        } else {
            // Fallback: mostrar kanban básico
            renderBasicKanban(container);
        }
        
    } catch (error) {
        console.error('[Integration] ❌ Error inicializando:', error);
        renderKanbanError(error);
    }
}

/**
 * Cargar clases del kanban dinámicamente
 */
async function loadKanbanClasses() {
    const scripts = [
        'enhanced-kanban-crm.js',
        'enhanced-kanban-modals.js',
        'enhanced-kanban-utils.js',
        'enhanced-kanban-calendar.js'
    ];
    
    for (const script of scripts) {
        if (!document.querySelector(`script[src*="${script}"]`)) {
            await loadScript(script);
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }
}

/**
 * Cargar script individual
 */
function loadScript(filename) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL(filename);
        script.onload = () => {
            resolve();
        };
        script.onerror = (error) => {
            console.error(`[Integration] ❌ Error cargando script: ${filename}`, error);
            resolve(); // Continuar aunque falle
        };
        document.head.appendChild(script);
    });
}

/**
 * Renderizar kanban básico como fallback
 */
function renderBasicKanban(container) {
    container.innerHTML = `
        <div style="
            background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
            padding: 20px 24px;
            border-bottom: 1px solid #334155;
            display: flex;
            justify-content: space-between;
            align-items: center;
        ">
            <h1 style="
                color: #f8fafc;
                font-size: 24px;
                font-weight: 700;
                margin: 0;
                display: flex;
                align-items: center;
                gap: 12px;
            ">
                <span style="font-size: 28px;">📋</span>
                CRM Kanban - WhatsApp Business
            </h1>
            <button onclick="document.getElementById('enhancedKanbanModal').remove()" style="
                background: #475569;
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 8px;
                font-size: 14px;
                cursor: pointer;
            ">← Cerrar</button>
        </div>
        
        <div style="
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-direction: column;
            text-align: center;
            padding: 40px;
        ">
            <div style="font-size: 48px; margin-bottom: 24px;">⚠️</div>
            <h2 style="color: #f8fafc; margin-bottom: 16px;">Kanban Básico</h2>
            <p style="color: #94a3b8; margin-bottom: 24px; max-width: 600px; line-height: 1.6;">
                El kanban mejorado no pudo cargarse completamente. 
                Por favor, recarga la página e intenta nuevamente.
            </p>
            <button onclick="window.location.reload()" style="
                background: #3b82f6;
                color: white;
                border: none;
                padding: 12px 24px;
                border-radius: 8px;
                cursor: pointer;
                font-size: 14px;
            ">🔄 Recargar Página</button>
        </div>
    `;
}

/**
 * Mostrar error en el kanban
 */
function renderKanbanError(error) {
    const container = document.getElementById('enhancedKanbanContainer');
    if (container) {
        container.innerHTML = `
            <div style="
                background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
                padding: 20px 24px;
                border-bottom: 1px solid #334155;
                display: flex;
                justify-content: space-between;
                align-items: center;
            ">
                <h1 style="color: #f8fafc; font-size: 24px; margin: 0;">❌ Error en CRM Kanban</h1>
                <button onclick="document.getElementById('enhancedKanbanModal').remove()" style="
                    background: #ef4444;
                    color: white;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 8px;
                    cursor: pointer;
                ">✕ Cerrar</button>
            </div>
            
            <div style="
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-direction: column;
                text-align: center;
                padding: 40px;
            ">
                <div style="font-size: 64px; margin-bottom: 24px;">💥</div>
                <h2 style="color: #f8fafc; margin-bottom: 16px;">Error cargando CRM Kanban</h2>
                <p style="color: #94a3b8; margin-bottom: 24px; max-width: 600px; line-height: 1.6;">
                    ${error.message || 'Error desconocido'}
                </p>
                <div style="display: flex; gap: 16px;">
                    <button onclick="window.location.reload()" style="
                        background: #3b82f6;
                        color: white;
                        border: none;
                        padding: 12px 24px;
                        border-radius: 8px;
                        cursor: pointer;
                    ">🔄 Recargar</button>
                        background: #6b7280;
                        color: white;
                        border: none;
                        padding: 12px 24px;
                        border-radius: 8px;
                        cursor: pointer;
                    ">🔍 Debug</button>
                </div>
            </div>
        `;
    }
}

/**
 * Cerrar modal del kanban
 */
function closeEnhancedKanbanModal() {
    const modal = document.getElementById('enhancedKanbanModal');
    if (modal) {
        modal.remove();
    }
}

/**
 * Agregar botón al CRM existente
 */
function addKanbanButton() {
    try {
        // Buscar la sección del kanban
        const kanbanSection = document.getElementById('kanban');
        if (!kanbanSection) {
            return;
        }
        
        const kanbanActions = kanbanSection.querySelector('.kanban-actions');
        if (!kanbanActions) {
            return;
        }
        
        // Verificar si ya existe
        if (document.getElementById('enhancedKanbanBtn')) {
            return;
        }
        
        // Crear botón
        const btn = document.createElement('button');
        btn.id = 'enhancedKanbanBtn';
        btn.className = 'btn-primary btn-sm';
        btn.innerHTML = '🚀 Kanban Pro';
        btn.title = 'Abrir Kanban CRM Mejorado';
        btn.style.cssText = `
            background: linear-gradient(135deg, #3b82f6, #1d4ed8) !important;
            color: white !important;
            border: none !important;
            padding: 8px 16px !important;
            border-radius: 6px !important;
            font-size: 12px !important;
            font-weight: 600 !important;
            cursor: pointer !important;
            margin-right: 8px !important;
        `;
        
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openEnhancedKanbanModal();
        });
        
        // Insertar al principio
        kanbanActions.insertBefore(btn, kanbanActions.firstChild);
        
        
    } catch (error) {
        console.error('[Integration] ❌ Error añadiendo botón:', error);
    }
}

/**
 * Interceptar botón existente
 */
function interceptExistingButton() {
    try {
        const expandBtn = document.getElementById('expandKanbanBtn');
        if (expandBtn) {
            // Remover listeners existentes
            const newBtn = expandBtn.cloneNode(true);
            expandBtn.parentNode.replaceChild(newBtn, expandBtn);
            
            // Añadir nuestro listener
            newBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                openEnhancedKanbanModal();
            });
            
        }
        
        // También interceptar el método del CRM si existe
        if (window.whatsappCRM && typeof window.whatsappCRM.openKanbanFull === 'function') {
            const original = window.whatsappCRM.openKanbanFull;
            window.whatsappCRM.openKanbanFull = function() {
                openEnhancedKanbanModal();
            };
        }
        
    } catch (error) {
        console.error('[Integration] ❌ Error interceptando:', error);
    }
}

// ==================== OBJETO GLOBAL ====================

/**
 * Objeto global disponible inmediatamente
 */
window.enhancedKanbanIntegration = {
    // Funciones principales
    openModal: openEnhancedKanbanModal,
    closeModal: closeEnhancedKanbanModal,
    
    // Utilidades
    addButton: addKanbanButton,
    interceptButton: interceptExistingButton,
    
    // Estado
    isReady: function() {
        return typeof window.EnhancedKanbanCRM !== 'undefined';
    },
    
    getStatus: function() {
        return {
            timestamp: new Date().toISOString(),
            integrationLoaded: true,
            kanbanClassLoaded: typeof window.EnhancedKanbanCRM !== 'undefined',
            whatsappCRMLoaded: typeof window.WhatsAppCRM !== 'undefined',
            currentModal: !!document.getElementById('enhancedKanbanModal'),
            buttonExists: !!document.getElementById('enhancedKanbanBtn'),
            location: window.location.href,
            scripts: Array.from(document.querySelectorAll('script[src*="enhanced-kanban"]')).map(s => s.src)
        };
    },
    
    // Funciones de testing
    test: function() {
        console.table(this.getStatus());
        return this.getStatus();
    },
    
    reinstall: function() {
        this.addButton();
        this.interceptButton();
    }
};

// ==================== AUTO-INICIALIZACIÓN ====================

/**
 * Función de inicialización automática
 */
function autoInit() {
    
    // Esperar a que el DOM esté listo
    function waitForDOM() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }
    
    function init() {
        // Esperar un poco para que el CRM se cargue
        setTimeout(() => {
            addKanbanButton();
            interceptExistingButton();
            
            // Observer para re-añadir botón si es necesario
            const observer = new MutationObserver((mutations) => {
                let needsReinit = false;
                mutations.forEach((mutation) => {
                    if (mutation.type === 'childList') {
                        mutation.addedNodes.forEach((node) => {
                            if (node.nodeType === 1) {
                                if (node.id === 'kanban' || 
                                    (node.querySelector && node.querySelector('#kanban'))) {
                                    needsReinit = true;
                                }
                            }
                        });
                    }
                });
                
                if (needsReinit) {
                    setTimeout(() => {
                        addKanbanButton();
                        interceptExistingButton();
                    }, 1000);
                }
            });
            
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
            
        }, 2000);
    }
    
    waitForDOM();
}

// Inicializar inmediatamente
autoInit();

