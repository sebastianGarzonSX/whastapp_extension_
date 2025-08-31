/**
 * ENHANCED KANBAN UTILS - UTILIDADES Y FUNCIONES COMPLEMENTARIAS
 * Notificaciones, Storage, Drag & Drop, y funciones de apoyo
 */

// Extensión final de la clase EnhancedKanbanCRM
if (window.EnhancedKanbanCRM) {
    
    Object.assign(window.EnhancedKanbanCRM.prototype, {
        
        /**
         * SISTEMA DE NOTIFICACIONES
         */
        showNotification(message, type = 'info', duration = 5000) {
            try {
                const notification = document.createElement('div');
                notification.className = `enhanced-notification ${type}`;
                
                const colors = {
                    success: '#22c55e',
                    error: '#ef4444',
                    warning: '#f59e0b',
                    info: '#3b82f6'
                };
                
                const icons = {
                    success: '✅',
                    error: '❌',
                    warning: '⚠️',
                    info: 'ℹ️'
                };
                
                notification.style.cssText = `
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    background: ${colors[type]};
                    color: white;
                    padding: 16px 20px;
                    border-radius: 8px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    z-index: 10003;
                    max-width: 400px;
                    font-size: 14px;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    animation: slideInRight 0.3s ease;
                    cursor: pointer;
                `;
                
                notification.innerHTML = `
                    <span>${icons[type]}</span>
                    <span>${message}</span>
                `;
                
                // CSS para animación
                if (!document.getElementById('notification-styles')) {
                    const styles = document.createElement('style');
                    styles.id = 'notification-styles';
                    styles.textContent = `
                        @keyframes slideInRight {
                            from { transform: translateX(100%); opacity: 0; }
                            to { transform: translateX(0); opacity: 1; }
                        }
                        @keyframes slideOutRight {
                            from { transform: translateX(0); opacity: 1; }
                            to { transform: translateX(100%); opacity: 0; }
                        }
                        .enhanced-notification:hover {
                            opacity: 0.8;
                        }
                    `;
                    document.head.appendChild(styles);
                }
                
                document.body.appendChild(notification);
                
                // Auto-remover
                setTimeout(() => {
                    notification.style.animation = 'slideOutRight 0.3s ease';
                    setTimeout(() => {
                        if (notification.parentElement) {
                            notification.remove();
                        }
                    }, 300);
                }, duration);
                
                // Remover al hacer click
                notification.addEventListener('click', () => {
                    notification.style.animation = 'slideOutRight 0.3s ease';
                    setTimeout(() => notification.remove(), 300);
                });
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error mostrando notificación:', error);
            }
        },

        showLoadingIndicator(message = 'Cargando...') {
            const existing = document.getElementById('enhanced-loading');
            if (existing) existing.remove();
            
            const loader = document.createElement('div');
            loader.id = 'enhanced-loading';
            loader.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(0,0,0,0.9);
                color: white;
                padding: 24px 32px;
                border-radius: 12px;
                z-index: 10004;
                display: flex;
                align-items: center;
                gap: 16px;
                font-size: 16px;
                backdrop-filter: blur(8px);
            `;
            
            loader.innerHTML = `
                <div style="
                    width: 24px;
                    height: 24px;
                    border: 3px solid rgba(255,255,255,0.3);
                    border-top: 3px solid white;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                "></div>
                <span>${message}</span>
            `;
            
            // CSS para spinner
            if (!document.getElementById('loading-styles')) {
                const styles = document.createElement('style');
                styles.id = 'loading-styles';
                styles.textContent = `
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `;
                document.head.appendChild(styles);
            }
            
            document.body.appendChild(loader);
        },

        hideLoadingIndicator() {
            const loader = document.getElementById('enhanced-loading');
            if (loader) loader.remove();
        },

        /**
         * FUNCIONES DE ACTUALIZACIÓN Y REFRESCO
         */
        async refreshData() {
            try {
                this.showLoadingIndicator('Actualizando datos del CRM...');
                
                // Recargar todos los datos
                await this.loadInitialData();
                
                // Re-renderizar el kanban
                await this.refreshColumns();
                
                this.hideLoadingIndicator();
                this.showNotification('✅ Datos actualizados correctamente', 'success');
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error refrescando datos:', error);
                this.hideLoadingIndicator();
                this.showNotification('❌ Error actualizando datos', 'error');
            }
        },

        async refreshColumns() {
            try {
                if (!this.container) return;
                
                const board = this.container.querySelector('#kanbanBoard');
                if (!board) return;
                
                
                // Limpiar y re-renderizar columnas
                board.innerHTML = `
                    ${this.renderAllContactsColumn()}
                    ${this.labels.map(label => this.renderLabelColumn(label)).join('')}
                `;
                
                // Reconfigurar drag & drop después de re-renderizar
                setTimeout(() => {
                    this.setupDragAndDrop();
                }, 100);
                
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error refrescando columnas:', error);
            }
        },

        /**
         * FUNCIONES FALTANTES PARA COMPLETAR EL SISTEMA
         */
        async getContactLabels(contact) {
            try {
                console.log(`[EnhancedKanban] 🏷️ Obteniendo etiquetas para contacto: ${contact.name}`);
                // Usar SimpleLabelsBridge para obtener etiquetas del contacto
                if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getContactLabels === 'function') {
                    return await window.SimpleLabelsBridge.getContactLabels(contact.id);
                }
                
                // Fallback: inferir etiquetas desde WhatsApp DOM
                return await this.inferContactLabelsFromDOM(contact);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error obteniendo etiquetas del contacto:', error);
                return [];
            }
        },

        async inferContactLabelsFromDOM(contact) {
            try {
                // Buscar el chat del contacto en la lista
                const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div');
                
                for (const chat of chatElements) {
                    const nameEl = chat.querySelector('span[title]');
                    if (nameEl && nameEl.getAttribute('title') === contact.name) {
                        // Buscar indicadores de etiquetas en el chat
                        const labelElements = chat.querySelectorAll('[data-testid="label"], .label-indicator, [style*="background-color"]');
                        
                        const labels = [];
                        labelElements.forEach(el => {
                            const labelText = el.textContent?.trim();
                            if (labelText && labelText.length > 0) {
                                labels.push({
                                    name: labelText,
                                    color: this.extractColorFromElement(el)
                                });
                            }
                        });
                        
                        return labels;
                    }
                }
                
                return [];
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error infiriendo etiquetas desde DOM:', error);
                return [];
            }
        },

        extractColorFromElement(element) {
            try {
                const style = window.getComputedStyle(element);
                return style.backgroundColor || style.color || '#64748b';
            } catch (error) {
                return '#64748b';
            }
        },

        getLastMessage(chatElement) {
            try {
                const messageSelectors = [
                    '[data-testid="last-msg-preview"]',
                    '._1VzZY', '.x1pi30zi',
                    'span[dir="ltr"]:last-child'
                ];
                
                for (const selector of messageSelectors) {
                    const msgEl = chatElement.querySelector(selector);
                    if (msgEl) {
                        const text = msgEl.textContent?.trim();
                        if (text && text.length > 0) {
                            return text.length > 50 ? text.substring(0, 50) + '...' : text;
                        }
                    }
                }
                
                return '';
                
            } catch (error) {
                return '';
            }
        },

        getUnreadCount(chatElement) {
            try {
                const unreadSelectors = [
                    '[data-testid="unread-count"]',
                    '.OUeyt', '._1pJ9J',
                    '[aria-label*="unread"]'
                ];
                
                for (const selector of unreadSelectors) {
                    const unreadEl = chatElement.querySelector(selector);
                    if (unreadEl) {
                        const count = parseInt(unreadEl.textContent?.trim() || '0');
                        return isNaN(count) ? 0 : count;
                    }
                }
                
                return 0;
                
            } catch (error) {
                return 0;
            }
        },

        getOnlineStatus(chatElement) {
            try {
                // Buscar indicadores de estado online
                const onlineIndicators = chatElement.querySelectorAll('[title*="online"], [title*="en línea"], .online-indicator');
                return onlineIndicators.length > 0;
                
            } catch (error) {
                return false;
            }
        },

        getFallbackContacts() {
            return [
                {
                    id: 'fallback_1',
                    name: 'Jessica Paez',
                    phone: '+57 312 6522481',
                    avatar: this.generateAvatarFromName('Jessica Paez'),
                    labels: [{ name: 'Nuevo cliente', color: '#22c55e' }],
                    lastMessage: 'Pero lo que te digo si Diana...',
                    unreadCount: 1,
                    isOnline: true
                },
                {
                    id: 'fallback_2',
                    name: 'SE - Comerciales',
                    phone: '+57 312 6522481',
                    avatar: this.generateAvatarFromName('SE - Comerciales'),
                    labels: [{ name: 'Nuevo pedido', color: '#f59e0b' }],
                    lastMessage: 'Backend 1. Patricia paga los...',
                    unreadCount: 0,
                    isOnline: false
                }
            ];
        },

        async updateContactLabels(contactId, newLabel, oldLabel) {
            try {
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) return;

                if (!contact.labels) contact.labels = [];
                
                // Remover etiqueta antigua si existe
                if (oldLabel && oldLabel !== 'all') {
                    contact.labels = contact.labels.filter(l => l.name !== oldLabel);
                }
                
                // Añadir nueva etiqueta si no es 'all'
                if (newLabel && newLabel !== 'all') {
                    const labelInfo = this.labels.find(l => l.name === newLabel);
                    if (labelInfo && !contact.labels.some(l => l.name === newLabel)) {
                        contact.labels.push({
                            name: newLabel,
                            color: labelInfo.color
                        });
                    }
                }
                
                console.log(`[EnhancedKanban] 📝 Etiquetas actualizadas para ${contact.name}:`, contact.labels);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error actualizando etiquetas del contacto:', error);
            }
        },

        /**
         * FUNCIÓN PARA REMOVER ETIQUETAS
         */
        async removeLabel(contactId, labelName) {
            try {
                console.log(`[EnhancedKanban] 🗑️ Removiendo etiqueta "${labelName}" del contacto:`, contactId);
                
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) {
                    this.showNotification('❌ Contacto no encontrado', 'error');
                    return;
                }
                
                this.showLoadingIndicator(`Removiendo etiqueta de ${contact.name}...`);
                
                // Remover etiqueta en WhatsApp
                await this.removeContactLabel(contactId, labelName);
                
                // Actualizar datos locales
                await this.updateContactLabels(contactId, null, labelName);
                
                // Refrescar columnas
                await this.refreshColumns();
                
                this.hideLoadingIndicator();
                this.showNotification(`✅ Etiqueta "${labelName}" removida de ${contact.name}`, 'success');
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error removiendo etiqueta:', error);
                this.hideLoadingIndicator();
                this.showNotification('❌ Error removiendo etiqueta', 'error');
            }
        },

        /**
         * SETUP DE EVENT LISTENERS GLOBALES
         */
        setupGlobalEventListeners() {
            // Cerrar modales con ESC
            document.addEventListener('keydown', (event) => {
                if (event.key === 'Escape') {
                    const modal = document.querySelector('.enhanced-modal, .whatsapp-overlay');
                    if (modal) {
                        modal.remove();
                    }
                }
            });

            // Cerrar modales haciendo click en el backdrop
            document.addEventListener('click', (event) => {
                if (event.target.classList.contains('enhanced-modal') || 
                    event.target.classList.contains('whatsapp-overlay')) {
                    event.target.remove();
                }
            });

            // Pedir permisos de notificación
            if (Notification.permission === 'default') {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                    }
                });
            }
        },

        setupEventListeners() {
            // Event listeners ya configurados en setupKanbanFunctionality

            try {
                // Delegación de clics para el botón Recordar
                document.addEventListener('click', (e) => {
                    const btn = e.target.closest && e.target.closest('.reminder-btn');
                    if (!btn) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const contactId = btn.getAttribute('data-contact-id');
                    const instance = window.enhancedKanban || this;
                    if (instance && typeof instance.showReminderModal === 'function') {
                        instance.showReminderModal(contactId);
                    }
                }, true);
            } catch (err) {
                console.error('[EnhancedKanban] ❌ Error agregando listener de Recordar:', err);
            }
        },

        /**
         * FUNCIÓN PARA CERRAR EL KANBAN
         */
        close() {
            try {
                
                if (this.container) {
                    this.container.style.display = 'none';
                }
                
                // Remover modales abiertos
                document.querySelectorAll('.enhanced-modal, .whatsapp-overlay').forEach(modal => {
                    modal.remove();
                });
                
                this.showNotification('👋 CRM Kanban cerrado', 'info');
                
                // Regresar al sidebar o vista anterior
                if (window.whatsappCRM && typeof window.whatsappCRM.showSection === 'function') {
                    window.whatsappCRM.showSection('dashboard');
                }
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error cerrando kanban:', error);
            }
        }
    });
}

/**
 * FUNCIÓN GLOBAL PARA INICIALIZAR EL KANBAN MEJORADO
 */
window.initEnhancedKanban = async function(containerId = 'kanbanFullscreenContainer') {
    try {
        
        // Crear instancia si no existe
        if (!window.enhancedKanban) {
            window.enhancedKanban = new window.EnhancedKanbanCRM();
        }
        
        // Esperar a que esté inicializado
        let attempts = 0;
        while (!window.enhancedKanban.isInitialized && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        
        if (!window.enhancedKanban.isInitialized) {
            throw new Error('Timeout esperando inicialización');
        }
        
        // Renderizar el kanban
        await window.enhancedKanban.renderEnhancedKanban(containerId);
        
        return window.enhancedKanban;
        
    } catch (error) {
        console.error('[EnhancedKanban] ❌ Error inicializando kanban:', error);
        
        // Mostrar error en el contenedor
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = `
                <div style="
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    height: 100%;
                    text-align: center;
                    color: #ef4444;
                    background: #0f172a;
                    padding: 40px;
                ">
                    <div style="font-size: 64px; margin-bottom: 24px;">💥</div>
                    <h2 style="color: #f8fafc; margin-bottom: 16px;">Error cargando CRM Kanban</h2>
                    <p style="color: #94a3b8; margin-bottom: 24px; max-width: 600px;">${error.message}</p>
                    <button onclick="window.initEnhancedKanban()" style="
                        background: #3b82f6;
                        color: white;
                        border: none;
                        padding: 12px 24px;
                        border-radius: 8px;
                        cursor: pointer;
                        font-size: 14px;
                    ">🔄 Reintentar</button>
                </div>
            `;
        }
        
        return null;
    }
};

