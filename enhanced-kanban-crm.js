/**
 * ENHANCED KANBAN CRM - SISTEMA COMPLETO DE GESTIÓN DE CONTACTOS
 * Versión mejorada con drag & drop real, recordatorios y funcionalidades avanzadas
 */

class EnhancedKanbanCRM {
    constructor() {
        
        this.isInitialized = false;
        this.contacts = [];
        this.labels = [];
        this.reminders = [];
        this.notes = {};
        this.draggedElement = null;
        this.currentUser = null;
        
        // Estados del CRM
        this.isDragging = false;
        this.currentFilter = 'all';
        this.searchQuery = '';
        
        // Referencias DOM
        this.container = null;
        this.columns = new Map();
        
        this.init();
    }

    async init() {
        try {
            
            // Cargar datos iniciales
            await this.loadInitialData();
            
            // Configurar event listeners globales
            this.setupGlobalEventListeners();
            
            this.isInitialized = true;
            
            // Forzar actualización de contactos después de 3 segundos
            setTimeout(() => {
                this.forceContactsRefresh();
            }, 3000);
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error inicializando:', error);
        }
    }

    /**
     * Forzar actualización de contactos y re-renderizado
     */
    async forceContactsRefresh() {
        try {
            
            // Recargar contactos desde IndexedDB
            const newContacts = await this.extractAllWhatsAppContacts();
            
            if (newContacts && newContacts.length > 0) {
                this.contacts = newContacts;
                
                // Re-renderizar kanban si está visible
                if (this.container && document.body.contains(this.container)) {
                    this.render();
                }
            } else {
            }
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error actualizando contactos:', error);
        }
    }

    async loadInitialData() {
        try {
            // 1. HARDCODEAR LAS 10 ETIQUETAS ESPECÍFICAS DEL USUARIO
            this.labels = [
                { name: 'Cliente potencial', color: '#3b82f6', id: 'cliente-potencial' },
                { name: 'Importante', color: '#ef4444', id: 'importante' },
                { name: 'Nuevo cliente', color: '#22c55e', id: 'nuevo-cliente' },
                { name: 'Nuevo pedido', color: '#f59e0b', id: 'nuevo-pedido' },
                { name: 'Pagado', color: '#8b5cf6', id: 'pagado' },
                { name: 'Pago pendiente', color: '#f97316', id: 'pago-pendiente' },
                { name: 'Pedido finalizado', color: '#06b6d4', id: 'pedido-finalizado' },
                { name: 'Seguimiento', color: '#84cc16', id: 'seguimiento' },
                { name: 'test', color: '#6b7280', id: 'test' },
                { name: 'venta', color: '#ec4899', id: 'venta' }
            ];
            
            this.labels.forEach((label, index) => {
            });
            
            // 2. Cargar contactos - PRIMERO desde localStorage, luego desde IndexedDB
            
            // Intentar cargar desde localStorage primero
            const storedContacts = await this.loadContactsFromLocalStorage();
            if (storedContacts && storedContacts.length > 0) {
                this.contacts = storedContacts;
            } else {
                // Fallback: cargar desde IndexedDB
                this.contacts = await this.extractAllWhatsAppContacts();
                
                // Guardar en localStorage para futuras cargas
                if (this.contacts.length > 0) {
                    await this.saveContactsToLocalStorage();
                }
            }
            
            // 3. Sincronizar con SimpleLabelsBridge si está disponible (solo para colores)
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getLabels === 'function') {
                try {
                    const dynamicLabels = await window.SimpleLabelsBridge.getLabels();
                    
                    // Mantener las 10 hardcodeadas pero actualizar colores si existen en WhatsApp
                    dynamicLabels.forEach(dynLabel => {
                        const hardcodedLabel = this.labels.find(l => l.name === dynLabel.name);
                        if (hardcodedLabel && dynLabel.color) {
                            hardcodedLabel.color = dynLabel.color;
                        }
                    });
                } catch (syncError) {
                }
            }
            
            // 4. Cargar recordatorios del storage
            this.reminders = await this.loadReminders();

            // 5. Cargar notas del storage
            this.notes = await this.loadNotes();
            
            // Log de contactos para debug
            if (this.contacts.length > 0) {
                    try {
                        console.table(this.contacts.slice(0, 3).map(c => ({
                            name: c.name,
                            phone: c.phone,
                            labels: c.labels?.length || 0
                        })));
                    } catch (_) {
                        /* noop */
                    }
            }

            // Log estadísticas finales

        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error cargando datos:', error);
            // Fallback: arrays con las 10 etiquetas hardcodeadas
            this.contacts = [];
            this.labels = [
                { name: 'Cliente potencial', color: '#3b82f6', id: 'cliente-potencial' },
                { name: 'Importante', color: '#ef4444', id: 'importante' },
                { name: 'Nuevo cliente', color: '#22c55e', id: 'nuevo-cliente' },
                { name: 'Nuevo pedido', color: '#f59e0b', id: 'nuevo-pedido' },
                { name: 'Pagado', color: '#8b5cf6', id: 'pagado' },
                { name: 'Pago pendiente', color: '#f97316', id: 'pago-pendiente' },
                { name: 'Pedido finalizado', color: '#06b6d4', id: 'pedido-finalizado' },
                { name: 'Seguimiento', color: '#84cc16', id: 'seguimiento' },
                { name: 'test', color: '#6b7280', id: 'test' },
                { name: 'venta', color: '#ec4899', id: 'venta' }
            ];
        }
    }

    /**
     * EXTRACCIÓN MEJORADA DE CONTACTOS USANDO SimpleContactsBridge
     * Usa exactamente la misma estructura exitosa que las etiquetas
     */
        async extractAllWhatsAppContacts() {
        try {
            
            // ACCESO DIRECTO A INDEXEDDB (sin dependencias)
            const contacts = await this.getContactsFromIndexedDB();
            
            if (!contacts || contacts.length === 0) {
                return await this.extractContactsViaDOM();
            }
            
            return contacts;
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error extrayendo contactos desde IndexedDB:', error);
            return await this.extractContactsViaDOM();
        }
    }

    /**
     * MÉTODO DIRECTO: Obtener contactos desde IndexedDB sin dependencias
     */
    async getContactsFromIndexedDB() {
        try {
            
            // Abrir conexión a IndexedDB
            const db = await new Promise((resolve, reject) => {
                const request = indexedDB.open("model-storage");
                request.onerror = () => reject(request.error);
                request.onsuccess = () => resolve(request.result);
            });
            
            // Obtener contactos de la colección 'contact'
            const allContacts = await new Promise((resolve, reject) => {
                const transaction = db.transaction(['contact'], 'readonly');
                const store = transaction.objectStore('contact');
                const request = store.getAll();
                
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            
            
            const contacts = [];
            
            // Procesar cada contacto
            allContacts.forEach(contact => {
                try {
                    // Filtrar contactos válidos
                    if (!contact || !contact.id) return;
                    
                    // Determinar número de teléfono
                    let phoneNumber = '';
                    if (contact.phoneNumber) {
                        phoneNumber = contact.phoneNumber.split('@')[0];
                    } else if (contact.id) {
                        phoneNumber = contact.id.split('@')[0];
                    }
                    
                    // Filtrar grupos y mi propio número
                    const isGroup = contact.id.includes('@g.us') || contact.isGroup;
                    const isMyContact = contact.isMe || contact.isSelf;
                    const isStatusBroadcast = contact.id.includes('status@broadcast');
                    
                    if (!isGroup && !isMyContact && !isStatusBroadcast && phoneNumber) {
                        
                        // Extraer etiquetas del contacto
                        const labels = this.extractContactLabels(contact);
                        
                        contacts.push({
                            id: this.generateContactId({
                                name: contact.name || contact.pushname || 'Sin nombre',
                                phone: phoneNumber
                            }),
                            name: contact.name || contact.pushname || contact.verifiedName || contact.formattedName || 'Sin nombre',
                            phone: phoneNumber,
                            avatar: contact.profilePicThumb?.eurl || contact.profilePic || this.generateAvatarFromName(contact.name || 'U'),
                            
                            // Información del contacto
                            lastMessage: '',
                            unreadCount: 0,
                            isOnline: false,
                            lastSeen: contact.presence?.t || null,
                            
                            // Etiquetas
                            labels: labels,
                            
                            // Metadatos
                            isMyContact: false,
                            isAddressBookContact: false,
                            source: 'indexeddb_direct',
                            extractedAt: new Date().toISOString(),
                            
                            // Estado para el kanban
                            status: this.determineContactStatusFromLabels(labels)
                        });
                    }
                } catch (contactError) {
                }
            });
            
            return contacts;
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en acceso directo a IndexedDB:', error);
            return [];
        }
    }

    /**
     * Extraer etiquetas del contacto
     */
    extractContactLabels(contact) {
        try {
            const labels = [];
            
            if (contact.labels && Array.isArray(contact.labels)) {
                contact.labels.forEach(label => {
                    if (label && label.name) {
                        labels.push({
                            id: label.id,
                            name: label.name,
                            color: label.hexColor || label.color || '#00a884'
                        });
                    }
                });
            }
            
            return labels;
        } catch (e) {
            return [];
        }
    }

    /**
     * Determinar estado del contacto basado en etiquetas
     */
    determineContactStatusFromLabels(labels) {
        try {
            // Buscar etiquetas que indiquen estado
            for (const label of labels) {
                const labelName = label.name.toLowerCase();
                
                if (labelName.includes('nuevo') || labelName.includes('lead')) {
                    return 'nuevo';
                }
                if (labelName.includes('contactado') || labelName.includes('seguimiento')) {
                    return 'contactado';
                }
                if (labelName.includes('interesado') || labelName.includes('caliente')) {
                    return 'interesado';
                }
                if (labelName.includes('cliente') || labelName.includes('vendido')) {
                    return 'cliente';
                }
            }
            
            // Estado por defecto
            return 'todos';
        } catch (e) {
            return 'todos';
        }
    }

    /**
     * Método fallback para extraer contactos via DOM
     */
    async extractContactsViaDOM() {
        try {
            
            const contacts = [];
            const chatSelectors = [
                '[data-testid="chat-list"] > div[role="listitem"]',
                '[data-testid="chat-list"] > div',
                '[aria-label*="Chat list"] div[role="listitem"]'
            ];
            
            let chatElements = [];
            for (const selector of chatSelectors) {
                chatElements = document.querySelectorAll(selector);
                if (chatElements.length > 0) {
                    break;
                }
            }
            
            for (let i = 0; i < Math.min(chatElements.length, 50); i++) {
                try {
                    const contact = await this.parseWhatsAppContact(chatElements[i], i);
                    if (contact && contact.name && contact.name !== 'Desconocido') {
                        contacts.push(contact);
                    }
                } catch (parseError) {
                }
            }
            
            return contacts;
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en extracción DOM:', error);
            return this.getFallbackContacts();
        }
    }

    /**
     * Obtener último mensaje del chat usando WPP
     */
    getLastMessageFromChat(chatInfo) {
        try {
            if (!chatInfo || !chatInfo.lastReceivedKey) return '';
            
            const lastMessage = chatInfo.msgs?.last() || chatInfo.lastReceivedKey;
            if (lastMessage && lastMessage.body) {
                const text = lastMessage.body;
                return text.length > 50 ? text.substring(0, 50) + '...' : text;
            }
            
            return '';
        } catch (error) {
            return '';
        }
    }

    /**
     * Obtener etiquetas del contacto desde el store
     */
    getContactLabelsFromStore(storeContact) {
        try {
            const labels = [];
            
            // Método 1: Etiquetas directas del contacto
            if (storeContact.labels && Array.isArray(storeContact.labels)) {
                storeContact.labels.forEach(labelId => {
                    const labelInfo = this.labels.find(l => l.id === labelId);
                    if (labelInfo) {
                        labels.push({
                            id: labelId,
                            name: labelInfo.name,
                            color: labelInfo.color
                        });
                    }
                });
            }
            
            return labels;
        } catch (error) {
            return [];
        }
    }

    async parseWhatsAppContact(element, index) {
        try {
            // Extraer nombre
            const nameSelectors = [
                '[data-testid="conversation-info-header"] span[title]',
                '._21nHd span[title]', '._21nHd span',
                'span[dir="auto"][title]', 'span[dir="auto"]',
                '.x1jchvi3.x1fcty0u.x1a8lsjc'
            ];
            
            let name = 'Desconocido';
            for (const selector of nameSelectors) {
                const nameEl = element.querySelector(selector);
                if (nameEl) {
                    const extractedName = nameEl.getAttribute('title') || nameEl.textContent?.trim();
                    if (extractedName && extractedName.length > 0) {
                        name = extractedName;
                        break;
                    }
                }
            }
            
            // Extraer teléfono
            const phoneSelectors = [
                '[data-testid="cell-frame-secondary"]',
                '._3j7s9', '.x1jchvi3.x193iq5w.x1yztbdb',
                'span[dir="ltr"]'
            ];
            
            let phone = '';
            for (const selector of phoneSelectors) {
                const phoneEl = element.querySelector(selector);
                if (phoneEl) {
                    const phoneText = phoneEl.textContent?.trim();
                    if (phoneText && phoneText.match(/\+?[\d\s\-\(\)]{8,}/)) {
                        phone = phoneText;
                        break;
                    }
                }
            }
            
            // Extraer avatar
            const avatarEl = element.querySelector('img[src*="blob:"], img[src*="data:"], [role="img"]');
            const avatar = avatarEl?.src || this.generateAvatarFromName(name);
            
            return {
                id: this.generateContactId({ name, phone }),
                name,
                phone,
                avatar,
                source: 'whatsapp',
                extractedAt: new Date().toISOString(),
                index
            };
            
        } catch (error) {
            return null;
        }
    }

    generateContactId(contact) {
        const base = `${contact.name}_${contact.phone || 'unknown'}`;
        return btoa(base).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
    }

    generateAvatarFromName(name) {
        const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF'];
        const color = colors[name.length % colors.length];
        
        return `data:image/svg+xml,${encodeURIComponent(`
            <svg width="40" height="40" xmlns="http://www.w3.org/2000/svg">
                <circle cx="20" cy="20" r="20" fill="${color}"/>
                <text x="50%" y="50%" text-anchor="middle" dy="0.3em" fill="white" font-family="Arial" font-size="14" font-weight="bold">${initials}</text>
            </svg>
        `)}`;
    }

    /**
     * EXTRACCIÓN DE ETIQUETAS DE WHATSAPP
     */
    async extractWhatsAppLabels() {
        try {
            
            // Usar SimpleLabelsBridge si está disponible
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.getLabels === 'function') {
                const labels = await window.SimpleLabelsBridge.getLabels();
                return labels.map(label => ({
                    id: label.id || this.generateLabelId(label.name),
                    name: label.name,
                    color: label.color || '#00a884',
                    count: 0
                }));
            }
            
            // Fallback: extraer manualmente
            return await this.extractLabelsManually();
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error extrayendo etiquetas:', error);
            return this.getDefaultLabels();
        }
    }

    async extractLabelsManually() {
        try {
            // Buscar filtros de etiquetas en WhatsApp
            const filtersContainer = document.querySelector('[aria-label="chat-list-filters"]');
            if (!filtersContainer) return this.getDefaultLabels();
            
            const labelsButton = filtersContainer.querySelector('button[data-testid="labels-filter"], button:has([data-icon="ic-label-filled"])');
            if (!labelsButton) return this.getDefaultLabels();
            
            // Simular click para abrir menú
            labelsButton.click();
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Extraer etiquetas del menú
            const menuItems = document.querySelectorAll('div[role="application"] li[role="button"]');
            const labels = [];
            
            menuItems.forEach((item, index) => {
                try {
                    const nameEl = item.querySelector('span[title], span');
                    const colorEl = item.querySelector('[style*="background-color"], [style*="color"]');
                    
                    if (nameEl) {
                        const name = nameEl.textContent?.trim();
                        if (name && name.length > 0) {
                            labels.push({
                                id: this.generateLabelId(name),
                                name,
                                color: this.extractColor(colorEl) || `hsl(${index * 50}, 70%, 50%)`,
                                count: 0
                            });
                        }
                    }
                } catch (e) {
                }
            });
            
            // Cerrar menú
            document.addEventListener('click', (e) => {
                if (!e.target.closest('div[role="application"]')) {
                    const menu = document.querySelector('div[role="application"]');
                    if (menu) menu.remove();
                }
            }, { once: true });
            
            return labels;
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en extracción manual:', error);
            return this.getDefaultLabels();
        }
    }

    generateLabelId(name) {
        return `label_${btoa(name).replace(/[^a-zA-Z0-9]/g, '').substring(0, 12)}`;
    }

    extractColor(element) {
        if (!element) return null;
        
        const style = element.getAttribute('style') || '';
        const colorMatch = style.match(/(?:background-color|color):\s*([^;]+)/);
        return colorMatch ? colorMatch[1].trim() : null;
    }

    getDefaultLabels() {
        return [
            { id: 'nuevo_cliente', name: 'Nuevo cliente', color: '#10b981', count: 0 },
            { id: 'nuevo_pedido', name: 'Nuevo pedido', color: '#f59e0b', count: 0 },
            { id: 'pago_pendiente', name: 'Pago pendiente', color: '#ef4444', count: 0 },
            { id: 'pagado', name: 'Pagado', color: '#8b5cf6', count: 0 },
            { id: 'sin_leer', name: 'Sin leer', color: '#06b6d4', count: 0 },
            { id: 'seguimiento', name: 'Seguimiento', color: '#f97316', count: 0 }
        ];
    }

    /**
     * MÉTODO RENDER PRINCIPAL (alias para compatibilidad)
     */
    async render() {
        return await this.renderEnhancedKanban();
    }

    /**
     * RENDERIZADO DEL KANBAN MEJORADO
     */
    async renderEnhancedKanban(containerId = 'kanbanFullscreenContainer') {
        try {
            
            this.container = document.getElementById(containerId);
            if (!this.container) {
                console.error('[EnhancedKanban] ❌ Contenedor no encontrado:', containerId);
                return;
            }
            
            // Limpiar contenedor
            this.container.innerHTML = '';
            
            // Aplicar estilos al contenedor
            this.container.style.cssText = `
                width: 100% !important;
                height: 100vh !important;
                display: flex !important;
                flex-direction: column !important;
                background: #0f172a !important;
                color: #e2e8f0 !important;
                overflow: hidden !important;
            `;
            
            // Calcular estadísticas
            const stats = this.calculateStats();
            
            // Crear estructura HTML
            const kanbanHTML = `
                ${this.renderKanbanHeader(stats)}
                ${this.renderKanbanBoard()}
            `;
            
            this.container.innerHTML = kanbanHTML;
            
            // Configurar funcionalidades
            await this.setupKanbanFunctionality();
            
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error renderizando kanban:', error);
        }
    }

    renderKanbanHeader(stats) {
        return `
            <div class="enhanced-kanban-header" style="
                background: linear-gradient(135deg, #111827 0%, #1f2937 50%, #374151 100%);
                padding: 20px 24px;
                border-bottom: 1px solid #4b5563;
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-shrink: 0;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            ">
                <div class="header-title">
                    <h1 style="
                        color: #f9fafb;
                        font-size: 26px;
                        font-weight: 800;
                        margin: 0;
                        display: flex;
                        align-items: center;
                        gap: 12px;
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
                    ">
                        <span style="
                            font-size: 32px; 
                            background: linear-gradient(135deg, #10b981, #3b82f6);
                            -webkit-background-clip: text;
                            -webkit-text-fill-color: transparent;
                            filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.1));
                        ">📊</span>
                        CRM Kanban Professional
                    </h1>
                    <p style="
                        color: #d1d5db;
                        font-size: 14px;
                        margin: 4px 0 0 0;
                        font-weight: 500;
                    ">Gestión avanzada de contactos con drag & drop inteligente</p>
                </div>
                
                <div class="header-actions" style="
                    display: flex;
                    gap: 12px;
                    align-items: center;
                ">
                    <div class="stats-card" style="
                        background: linear-gradient(135deg, rgba(59, 130, 246, 0.15), rgba(59, 130, 246, 0.05));
                        color: #60a5fa;
                        padding: 10px 16px;
                        border-radius: 12px;
                        font-size: 14px;
                        font-weight: 600;
                        border: 1px solid rgba(59, 130, 246, 0.2);
                        backdrop-filter: blur(10px);
                    ">
                        <span style="margin-right: 6px;">👥</span>
                        ${stats.totalContacts} contactos
                    </div>
                    
                    <div class="stats-card" style="
                        background: linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(16, 185, 129, 0.05));
                        color: #34d399;
                        padding: 10px 16px;
                        border-radius: 12px;
                        font-size: 14px;
                        font-weight: 600;
                        border: 1px solid rgba(16, 185, 129, 0.2);
                        backdrop-filter: blur(10px);
                    ">
                        <span style="margin-right: 6px;">⏰</span>
                        ${stats.activeReminders} recordatorios
                    </div>
                    
                    <button class="refresh-btn" onclick="window.enhancedKanban.refreshData()" style="
                        background: linear-gradient(135deg, #3b82f6, #1d4ed8);
                        color: white;
                        border: none;
                        padding: 10px 18px;
                        border-radius: 10px;
                        font-size: 14px;
                        font-weight: 600;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: all 0.2s ease;
                        box-shadow: 0 2px 4px rgba(59, 130, 246, 0.2);
                    " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 8px rgba(59, 130, 246, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(59, 130, 246, 0.2)'">
                        <span>🔄</span> Actualizar
                    </button>
                    
                    <button class="close-btn" onclick="window.enhancedKanban.close()" style="
                        background: linear-gradient(135deg, #6b7280, #4b5563);
                        color: white;
                        border: none;
                        padding: 10px 18px;
                        border-radius: 10px;
                        font-size: 14px;
                        font-weight: 600;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: all 0.2s ease;
                        box-shadow: 0 2px 4px rgba(107, 114, 128, 0.2);
                    " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 8px rgba(107, 114, 128, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(107, 114, 128, 0.2)'">
                        <span>←</span> Cerrar
                    </button>
                </div>
            </div>
        `;
    }

    renderKanbanBoard() {
        // Debug de etiquetas antes de renderizar
        if (this.labels.length > 0) {
        } else {
        }
        
        return `
            <div class="enhanced-kanban-board" style="
                display: flex;
                gap: 20px;
                padding: 24px;
                height: calc(100% - 100px);
                overflow-x: auto;
                flex: 1;
                background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #111827 100%);
                position: relative;
            " id="kanbanBoard">
                <!-- Patrón de fondo elegante -->
                <div style="
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    opacity: 0.03;
                    background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0);
                    background-size: 20px 20px;
                    pointer-events: none;
                "></div>
                
                ${this.renderAllContactsColumn()}
                ${this.labels.map(label => this.renderLabelColumn(label)).join('')}
            </div>
        `;
    }

    renderAllContactsColumn() {
        const allContacts = this.contacts;
        
        // Debug log para verificar contactos
        if (allContacts.length > 0) {
        }
        
        return `
            <div class="kanban-column" data-column-type="all" style="
                flex: 1;
                min-width: 340px;
                max-width: 400px;
                background: linear-gradient(145deg, #1f2937 0%, #111827 100%);
                border-radius: 16px;
                border: 2px solid #10b981;
                display: flex;
                flex-direction: column;
                height: fit-content;
                max-height: calc(100vh - 180px);
                box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
                transition: all 0.3s ease;
            " onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 12px 35px rgba(0, 0, 0, 0.2)'" 
               onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 8px 25px rgba(0, 0, 0, 0.15)'">
                <div class="column-header" style="
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 20px 24px;
                    border-bottom: 1px solid rgba(16, 185, 129, 0.2);
                    background: linear-gradient(135deg, #10b981, #059669);
                    border-radius: 16px 16px 0 0;
                    box-shadow: 0 2px 8px rgba(16, 185, 129, 0.2);
                ">
                    <div class="column-title" style="
                        display: flex;
                        align-items: center;
                        gap: 10px;
                        color: white;
                    ">
                        <span style="
                            font-size: 20px;
                            background: rgba(255,255,255,0.2);
                            padding: 8px;
                            border-radius: 10px;
                            backdrop-filter: blur(10px);
                        ">👥</span>
                        <div style="display: flex; flex-direction: column;">
                            <span style="font-size: 16px; font-weight: 700; letter-spacing: 0.5px;">Todos los contactos</span>
                            <span style="font-size: 12px; opacity: 0.9; font-weight: 500;">Base de datos completa</span>
                        </div>
                        <span class="contact-count" style="
                            background: linear-gradient(135deg, rgba(255,255,255,0.25), rgba(255,255,255,0.15));
                            padding: 6px 12px;
                            border-radius: 15px;
                            font-size: 13px;
                            font-weight: 700;
                            border: 1px solid rgba(255,255,255,0.2);
                            backdrop-filter: blur(10px);
                        ">${allContacts.length}</span>
                    </div>
                    
                    <div class="column-actions" style="display: flex; gap: 8px;">
                        <button class="column-menu-btn" style="
                            background: rgba(255,255,255,0.15);
                            border: 1px solid rgba(255,255,255,0.2);
                            color: white;
                            padding: 8px 10px;
                            border-radius: 8px;
                            cursor: pointer;
                            font-size: 14px;
                            transition: all 0.2s ease;
                            backdrop-filter: blur(10px);
                        " onmouseover="this.style.background='rgba(255,255,255,0.25)'" 
                           onmouseout="this.style.background='rgba(255,255,255,0.15)'">⋮</button>
                    </div>
                </div>
                
                <div class="column-body" data-column-id="all" style="
                    flex: 1;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 16px;
                    gap: 12px;
                    display: flex;
                    flex-direction: column;
                    background: linear-gradient(145deg, #1f2937 0%, #111827 100%);
                    border-radius: 0 0 16px 16px;
                    min-height: 200px;
                    max-height: calc(100vh - 220px);
                    scroll-behavior: smooth;
                    scrollbar-width: thin;
                    scrollbar-color: #4b5563 #1f2937;
                " 
                ondrop="event.preventDefault(); window.enhancedKanban?.handleDrop?.(event, 'all')" 
                ondragover="event.preventDefault(); window.enhancedKanban?.handleDragOver?.(event)"
                ondragleave="window.enhancedKanban?.handleDragLeave?.(event)"
                data-column-type="all"
                data-label-name="all">
                    ${allContacts.map(contact => this.renderContactCard(contact, 'all')).join('')}
                    ${allContacts.length === 0 ? `
                        <div style="
                            text-align: center;
                            color: #9ca3af;
                            padding: 40px 20px;
                            font-style: italic;
                        ">
                            <div style="font-size: 48px; margin-bottom: 16px; opacity: 0.5;">📱</div>
                            <p>No hay contactos disponibles</p>
                            <p style="font-size: 12px; margin-top: 8px;">Verifica que WhatsApp esté cargado</p>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    renderLabelColumn(label) {
        const labelContacts = this.contacts.filter(contact => 
            contact.labels && contact.labels.some(l => l.name === label.name)
        );
        
        const lightColor = this.lightenColor(label.color, 15);
        const darkColor = this.darkenColor(label.color, 20);
        
        return `
            <div class="kanban-column" data-column-type="label" data-label-id="${label.id}" data-label-name="${label.name}" style="
                flex: 1;
                min-width: 340px;
                max-width: 400px;
                background: linear-gradient(145deg, #1f2937 0%, #111827 100%);
                border-radius: 16px;
                border: 2px solid ${label.color};
                display: flex;
                flex-direction: column;
                height: fit-content;
                max-height: calc(100vh - 180px);
                box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
                transition: all 0.3s ease;
            " onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 12px 35px rgba(0, 0, 0, 0.2)'" 
               onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 8px 25px rgba(0, 0, 0, 0.15)'">
                <div class="column-header" style="
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 20px 24px;
                    border-bottom: 1px solid ${this.hexToRgba(label.color, 0.2)};
                    background: linear-gradient(135deg, ${label.color}, ${darkColor});
                    border-radius: 16px 16px 0 0;
                    box-shadow: 0 2px 8px ${this.hexToRgba(label.color, 0.2)};
                ">
                    <div class="column-title" style="
                        display: flex;
                        align-items: center;
                        gap: 10px;
                        color: white;
                    ">
                        <span style="
                            width: 20px;
                            height: 20px;
                            background: rgba(255,255,255,0.9);
                            border-radius: 50%;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            font-size: 10px;
                            font-weight: 700;
                            color: ${label.color};
                            border: 2px solid rgba(255,255,255,0.3);
                            backdrop-filter: blur(10px);
                        ">●</span>
                        <div style="display: flex; flex-direction: column;">
                            <span style="font-size: 16px; font-weight: 700; letter-spacing: 0.5px;">${label.name}</span>
                            <span style="font-size: 12px; opacity: 0.9; font-weight: 500;">Etiqueta activa</span>
                        </div>
                        <span class="contact-count" style="
                            background: linear-gradient(135deg, rgba(255,255,255,0.25), rgba(255,255,255,0.15));
                            padding: 6px 12px;
                            border-radius: 15px;
                            font-size: 13px;
                            font-weight: 700;
                            border: 1px solid rgba(255,255,255,0.2);
                            backdrop-filter: blur(10px);
                        ">${labelContacts.length}</span>
                    </div>
                    
                    <div class="column-actions" style="display: flex; gap: 8px;">
                        <button class="column-menu-btn" style="
                            background: rgba(255,255,255,0.15);
                            border: 1px solid rgba(255,255,255,0.2);
                            color: white;
                            padding: 8px 10px;
                            border-radius: 8px;
                            cursor: pointer;
                            font-size: 14px;
                            transition: all 0.2s ease;
                            backdrop-filter: blur(10px);
                        " onmouseover="this.style.background='rgba(255,255,255,0.25)'" 
                           onmouseout="this.style.background='rgba(255,255,255,0.15)'">⋮</button>
                    </div>
                </div>
                
                <div class="column-body" data-column-id="${label.id}" data-label-name="${label.name}" style="
                    flex: 1;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 16px;
                    gap: 12px;
                    display: flex;
                    flex-direction: column;
                    background: linear-gradient(145deg, #1f2937 0%, #111827 100%);
                    border-radius: 0 0 16px 16px;
                    min-height: 200px;
                    max-height: calc(100vh - 220px);
                    scroll-behavior: smooth;
                    scrollbar-width: thin;
                    scrollbar-color: #4b5563 #1f2937;
                    transition: all 0.3s ease;
                " 
                ondrop="event.preventDefault(); window.enhancedKanban?.handleDrop?.(event, '${label.name}')" 
                ondragover="event.preventDefault(); window.enhancedKanban?.handleDragOver?.(event)"
                ondragleave="window.enhancedKanban?.handleDragLeave?.(event)"
                data-column-type="label"
                data-label-name="${label.name}">
                    ${labelContacts.map(contact => this.renderContactCard(contact, label.name)).join('')}
                    ${labelContacts.length === 0 ? `
                        <div style="
                            text-align: center;
                            color: #9ca3af;
                            padding: 40px 20px;
                            font-style: italic;
                            border: 2px dashed #374151;
                            border-radius: 12px;
                            background: rgba(55, 65, 81, 0.1);
                        ">
                            <div style="font-size: 36px; margin-bottom: 12px; opacity: 0.5;">🏷️</div>
                            <p>Arrastra contactos aquí</p>
                            <p style="font-size: 12px; margin-top: 8px; color: ${label.color};">Etiqueta: ${label.name}</p>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    renderContactCard(contact, columnType) {
        const activeReminders = this.reminders.filter(r => r.contactId === contact.id && r.status === 'active');
        const hasReminder = activeReminders.length > 0;
        const hasNotes = this.notes[contact.id] && this.notes[contact.id].length > 0;
        
        // Obtener el próximo recordatorio
        const nextReminder = activeReminders.length > 0 ? 
            activeReminders.sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`))[0] : null;
        
        return `
            <div class="contact-card modern-card" 
                 data-contact-id="${contact.id}" 
                 data-contact-name="${contact.name || contact.phone || 'Sin nombre'}"
                 data-contact-phone="${contact.phone || ''}"
                 data-column-type="${columnType}"
                 draggable="true"
                 ondragstart="window.enhancedKanban?.handleDragStart?.(event)"
                 ondragend="window.enhancedKanban?.handleDragEnd?.(event)"
                 style="
                    background: linear-gradient(135deg, #1e293b 0%, #334155 50%, #475569 100%);
                    border: 1px solid rgba(148, 163, 184, 0.2);
                    border-radius: 16px;
                    padding: 18px;
                    cursor: grab;
                    transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                    position: relative;
                    box-shadow: 
                        0 4px 20px rgba(0, 0, 0, 0.15),
                        0 1px 3px rgba(0, 0, 0, 0.1),
                        inset 0 1px 0 rgba(255, 255, 255, 0.1);
                    backdrop-filter: blur(10px);
                    margin-bottom: 0;
                    transform: translateZ(0);
                    will-change: transform, box-shadow;
                    user-select: none;
                    flex-shrink: 0;
                    min-height: 180px;
                    overflow: hidden;
                " onmouseover="this.style.transform='translateY(-8px) scale(1.02) rotateX(5deg)'; this.style.boxShadow='0 20px 40px rgba(0, 0, 0, 0.25), 0 8px 16px rgba(59, 130, 246, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.2)'; this.style.borderColor='rgba(59, 130, 246, 0.4)'; this.style.zIndex='10'" 
                   onmouseout="this.style.transform='translateY(0) scale(1) rotateX(0deg)'; this.style.boxShadow='0 4px 20px rgba(0, 0, 0, 0.15), 0 1px 3px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.1)'; this.style.borderColor='rgba(148, 163, 184, 0.2)'; this.style.zIndex='1'"
                   ondragenter="this.style.cursor='grabbing'"
                   ondragleave="this.style.cursor='grab'">
                
                <!-- Efecto de brillo superior -->
                <div style="
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 1px;
                    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
                "></div>
                
                <!-- Header moderno del contacto -->
                <div class="contact-header" style="
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    margin-bottom: 16px;
                    padding-bottom: 14px;
                    border-bottom: 1px solid rgba(148, 163, 184, 0.2);
                    position: relative;
                ">
                    <div style="position: relative;">
                        <img src="${contact.avatar || this.generateAvatarFromName(contact.name || 'U')}" alt="${contact.name}" 
                             onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"
                             style="
                            width: 52px;
                            height: 52px;
                            border-radius: 50%;
                            border: 3px solid rgba(255, 255, 255, 0.2);
                            box-shadow: 
                                0 4px 12px rgba(0, 0, 0, 0.3),
                                0 0 0 1px rgba(255, 255, 255, 0.1);
                            object-fit: cover;
                            flex-shrink: 0;
                            transition: all 0.3s ease;
                        ">
                        <div style="
                            display: none;
                            width: 52px;
                            height: 52px;
                            border-radius: 50%;
                            border: 3px solid rgba(255, 255, 255, 0.2);
                            box-shadow: 
                                0 4px 12px rgba(0, 0, 0, 0.3),
                                0 0 0 1px rgba(255, 255, 255, 0.1);
                            background: linear-gradient(135deg, #3b82f6, #1e40af);
                            color: white;
                            font-size: 20px;
                            font-weight: bold;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                        ">${(contact.name || 'U').charAt(0).toUpperCase()}</div>
                        ${contact.isOnline ? `
                        <div class="online-indicator" style="
                            position: absolute;
                            bottom: 2px;
                            right: 2px;
                            width: 14px;
                            height: 14px;
                            background: #10b981;
                            border: 3px solid white;
                            border-radius: 50%;
                            box-shadow: 0 2px 8px rgba(16, 185, 129, 0.4);
                        "></div>
                        ` : ''}
                    </div>
                    
                    <div class="contact-info" style="flex: 1; min-width: 0;">
                        <div class="contact-name" style="
                            color: #f8fafc;
                            font-weight: 700;
                            font-size: 16px;
                            line-height: 1.3;
                            margin-bottom: 6px;
                            word-wrap: break-word;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                            max-width: 100%;
                            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        ">${contact.name || contact.phone || 'Contacto sin nombre'}</div>
                        
                        ${contact.name && contact.phone ? `
                        <div class="contact-phone" style="
                            color: #cbd5e1;
                            font-size: 12px;
                            font-weight: 500;
                            font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace;
                            background: rgba(15, 23, 42, 0.6);
                            padding: 4px 8px;
                            border-radius: 8px;
                            display: inline-flex;
                            align-items: center;
                            gap: 4px;
                            border: 1px solid rgba(148, 163, 184, 0.2);
                        ">
                            <span style="color: #22c55e;">📱</span> 
                            ${contact.phone}
                        </div>
                        ` : ''}
                    </div>
                    
                    <!-- Estado online/tiempo -->
                    <div style="
                        position: absolute;
                        top: -2px;
                        right: -2px;
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        background: ${contact.isOnline ? 'linear-gradient(135deg, #22c55e, #16a34a)' : 'linear-gradient(135deg, #64748b, #475569)'};
                        border: 2px solid #1e293b;
                        box-shadow: 0 0 8px ${contact.isOnline ? 'rgba(34, 197, 94, 0.4)' : 'rgba(100, 116, 139, 0.2)'};
                    "></div>
                </div>
                
                <!-- COLUMNA INDICA LA ETIQUETA - No mostrar etiquetas redundantes -->
                
                <!-- Último mensaje con diseño moderno -->
                ${contact.lastMessage ? `
                <div class="last-message" style="
                    color: #e2e8f0;
                    font-size: 13px;
                    margin-bottom: 12px;
                    background: linear-gradient(135deg, rgba(15, 23, 42, 0.8), rgba(30, 41, 59, 0.6));
                    padding: 10px 12px;
                    border-radius: 12px;
                    border: 1px solid rgba(148, 163, 184, 0.1);
                    border-left: 3px solid #3b82f6;
                    font-style: italic;
                    line-height: 1.4;
                    max-height: 44px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;
                    backdrop-filter: blur(10px);
                    position: relative;
                ">
                    <div style="
                        position: absolute;
                        top: 0;
                        left: 0;
                        right: 0;
                        height: 1px;
                        background: linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.3), transparent);
                    "></div>
                    <span style="color: #94a3b8; font-size: 11px; margin-right: 6px;">💬</span>"${contact.lastMessage}"
                </div>
                ` : ''}
                
                <!-- Indicadores con glassmorphism -->
                <div class="contact-indicators" style="
                    display: flex;
                    gap: 6px;
                    margin-bottom: 12px;
                    flex-wrap: wrap;
                    justify-content: flex-start;
                ">
                    ${contact.unreadCount > 0 ? `
                    <span class="status-badge" style="
                        background: linear-gradient(135deg, #ef4444, #dc2626);
                        color: white;
                        font-size: 10px;
                        padding: 4px 8px;
                        border-radius: 12px;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        gap: 3px;
                        box-shadow: 
                            0 2px 8px rgba(239, 68, 68, 0.4),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        border: 1px solid rgba(239, 68, 68, 0.3);
                        backdrop-filter: blur(10px);
                    ">
                        <span style="filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">💬</span> 
                        ${contact.unreadCount}
                    </span>
                    ` : ''}
                    
                    ${hasReminder ? `
                    <span class="status-badge reminder-badge" style="
                        background: linear-gradient(135deg, #f59e0b, #d97706);
                        color: white;
                        font-size: 10px;
                        padding: 6px 10px;
                        border-radius: 12px;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        gap: 4px;
                        box-shadow: 
                            0 2px 8px rgba(245, 158, 11, 0.4),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        border: 1px solid rgba(245, 158, 11, 0.3);
                        backdrop-filter: blur(10px);
                        cursor: pointer;
                        transition: all 0.2s;
                        max-width: 100%;
                        overflow: hidden;
                    " onclick="event.stopPropagation(); window.enhancedKanban?.showReminderDetails?.('${contact.id}')">
                        <span style="filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">📅</span>
                        <div style="display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2;">
                            <span style="font-weight: 700;">${nextReminder.title.length > 15 ? nextReminder.title.substring(0, 15) + '...' : nextReminder.title}</span>
                            <span style="font-size: 9px; opacity: 0.9;">
                                ${this.formatDateShort(nextReminder.date)} ${nextReminder.time}
                                ${activeReminders.length > 1 ? ` (+${activeReminders.length - 1})` : ''}
                            </span>
                        </div>
                    </span>
                    ` : ''}
                    
                    ${hasNotes ? `
                    <span class="status-badge" style="
                        background: linear-gradient(135deg, #3b82f6, #2563eb);
                        color: white;
                        font-size: 10px;
                        padding: 4px 8px;
                        border-radius: 12px;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        gap: 3px;
                        box-shadow: 
                            0 2px 8px rgba(59, 130, 246, 0.4),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        border: 1px solid rgba(59, 130, 246, 0.3);
                        backdrop-filter: blur(10px);
                    ">
                        <span style="filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">📝</span>
                        Notas
                    </span>
                    ` : ''}
                </div>
                
                <!-- Botones de acción con glassmorphism y todas las funcionalidades -->
                <div class="contact-actions" style="
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 10px;
                    margin-top: auto;
                    padding-top: 16px;
                    border-top: 1px solid rgba(148, 163, 184, 0.2);
                    position: relative;
                ">
                    <!-- Efecto de brillo superior -->
                    <div style="
                        position: absolute;
                        top: 0;
                        left: 20%;
                        right: 20%;
                        height: 1px;
                        background: linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.4), transparent);
                    "></div>
                    <!-- Fila 1: Chat y Notas con glassmorphism -->
                    <button class="action-btn chat-btn modern-btn" 
                            data-contact-id="${contact.id}"
                            data-contact-phone="${contact.phone || ''}"
                            onclick="window.enhancedKanban?.openWhatsAppChat?.('${contact.id}') || window.open('https://wa.me/${(contact.phone || '').replace(/[^\d]/g, '')}', '_blank')"
                            title="Abrir chat en WhatsApp"
                            style="
                        background: linear-gradient(135deg, #22c55e, #16a34a);
                        color: white;
                        border: 1px solid rgba(34, 197, 94, 0.3);
                        padding: 10px 14px;
                        border-radius: 12px;
                        font-size: 11px;
                        cursor: pointer;
                        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 6px;
                        box-shadow: 
                            0 4px 12px rgba(34, 197, 94, 0.3),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        backdrop-filter: blur(10px);
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        position: relative;
                        overflow: hidden;
                    " onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(34, 197, 94, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 12px rgba(34, 197, 94, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)'">
                        <span style="font-size: 13px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">💬</span> 
                        <span style="letter-spacing: 0.5px;">Chat</span>
                        <!-- Efecto de brillo al hover -->
                        <div style="
                            position: absolute;
                            top: -50%;
                            left: -50%;
                            width: 200%;
                            height: 200%;
                            background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
                            transform: translateX(-100%);
                            transition: transform 0.6s ease;
                        "></div>
                    </button>
                    
                    <button class="action-btn notes-btn modern-btn" 
                            data-contact-id="${contact.id}"
                            onclick="window.enhancedKanban?.showNotesModal?.('${contact.id}') || alert('Función de notas no disponible')"
                            title="Ver/Editar notas del contacto"
                            style="
                        background: linear-gradient(135deg, #3b82f6, #2563eb);
                        color: white;
                        border: 1px solid rgba(59, 130, 246, 0.3);
                        padding: 10px 14px;
                        border-radius: 12px;
                        font-size: 11px;
                        cursor: pointer;
                        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 6px;
                        box-shadow: 
                            0 4px 12px rgba(59, 130, 246, 0.3),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        backdrop-filter: blur(10px);
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        position: relative;
                        overflow: hidden;
                    " onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(59, 130, 246, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 12px rgba(59, 130, 246, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)'">
                        <span style="font-size: 13px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">📝</span>
                        <span style="letter-spacing: 0.5px;">Notas</span>
                        <div style="
                            position: absolute;
                            top: -50%;
                            left: -50%;
                            width: 200%;
                            height: 200%;
                            background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
                            transform: translateX(-100%);
                            transition: transform 0.6s ease;
                        "></div>
                    </button>
                    
                    <!-- Fila 2: Recordatorio y Acción específica -->
                    <button class="action-btn reminder-btn modern-btn" 
                            data-contact-id="${contact.id}"
                            onclick="window.enhancedKanban?.showReminderModal?.('${contact.id}') || alert('Función de recordatorios no disponible')"
                            title="Agendar recordatorio"
                            style="
                        background: linear-gradient(135deg, #f59e0b, #d97706);
                        color: white;
                        border: 1px solid rgba(245, 158, 11, 0.3);
                        padding: 10px 14px;
                        border-radius: 12px;
                        font-size: 11px;
                        cursor: pointer;
                        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 6px;
                        box-shadow: 
                            0 4px 12px rgba(245, 158, 11, 0.3),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        backdrop-filter: blur(10px);
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        position: relative;
                        overflow: hidden;
                    " onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(245, 158, 11, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 12px rgba(245, 158, 11, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)'">
                        <span style="font-size: 13px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">⏰</span>
                        <span style="letter-spacing: 0.5px;">Recordar</span>
                        <div style="
                            position: absolute;
                            top: -50%;
                            left: -50%;
                            width: 200%;
                            height: 200%;
                            background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
                            transform: translateX(-100%);
                            transition: transform 0.6s ease;
                        "></div>
                    </button>
                    
                    ${columnType !== 'all' ? `
                    <button class="action-btn remove-label-btn modern-btn" 
                            data-contact-id="${contact.id}" 
                            data-label="${columnType}"
                            onclick="window.enhancedKanban?.removeLabel?.('${contact.id}', '${columnType}')"
                            title="Quitar de ${columnType}"
                            style="
                        background: linear-gradient(135deg, #ef4444, #dc2626);
                        color: white;
                        border: 1px solid rgba(239, 68, 68, 0.3);
                        padding: 10px 14px;
                        border-radius: 12px;
                        font-size: 11px;
                        cursor: pointer;
                        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 6px;
                        box-shadow: 
                            0 4px 12px rgba(239, 68, 68, 0.3),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        backdrop-filter: blur(10px);
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        position: relative;
                        overflow: hidden;
                    " onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(239, 68, 68, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 12px rgba(239, 68, 68, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)'">
                        <span style="font-size: 13px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">🗑️</span>
                        <span style="letter-spacing: 0.5px;">Quitar</span>
                        <div style="
                            position: absolute;
                            top: -50%;
                            left: -50%;
                            width: 200%;
                            height: 200%;
                            background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
                            transform: translateX(-100%);
                            transition: transform 0.6s ease;
                        "></div>
                    </button>
                    ` : `
                    <button class="action-btn more-btn modern-btn" 
                            data-contact-id="${contact.id}"
                            onclick="window.enhancedKanban?.showContactMenu?.('${contact.id}') || alert('Menú de contacto no disponible')"
                            title="Más opciones"
                            style="
                        background: linear-gradient(135deg, #8b5cf6, #7c3aed);
                        color: white;
                        border: 1px solid rgba(139, 92, 246, 0.3);
                        padding: 10px 14px;
                        border-radius: 12px;
                        font-size: 11px;
                        cursor: pointer;
                        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 6px;
                        box-shadow: 
                            0 4px 12px rgba(139, 92, 246, 0.3),
                            inset 0 1px 0 rgba(255, 255, 255, 0.2);
                        backdrop-filter: blur(10px);
                        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                        position: relative;
                        overflow: hidden;
                    " onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(139, 92, 246, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'" 
                       onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 12px rgba(139, 92, 246, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)'">
                        <span style="font-size: 13px; filter: drop-shadow(0 1px 1px rgba(0,0,0,0.3));">⚙️</span>
                        <span style="letter-spacing: 0.5px;">Más</span>
                        <div style="
                            position: absolute;
                            top: -50%;
                            left: -50%;
                            width: 200%;
                            height: 200%;
                            background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
                            transform: translateX(-100%);
                            transition: transform 0.6s ease;
                        "></div>
                    </button>
                    `}
                </div>
            </div>
        `;
    }

    /**
     * Renderizar etiquetas del contacto usando el MISMO MÉTODO que el topbar
     */
    renderContactLabels(contact) {
        try {
            // Debug para verificar etiquetas del contacto
            
            if (!contact.labels || !Array.isArray(contact.labels) || contact.labels.length === 0) {
                return `
                    <div style="
                        color: #94a3b8;
                        font-size: 12px;
                        font-style: italic;
                        padding: 8px;
                        text-align: center;
                        background: rgba(148, 163, 184, 0.1);
                        border-radius: 8px;
                        border: 1px dashed #cbd5e1;
                    ">Sin etiquetas asignadas</div>
                `;
            }
            
            // Renderizar cada etiqueta con el estilo del topbar
            return contact.labels.map(label => {
                const labelColor = label.color || label.hexColor || '#3b82f6';
                const labelName = label.name || 'Sin nombre';
                
                return `
                    <div class="contact-label" style="
                        background: linear-gradient(135deg, ${labelColor}15, ${labelColor}08);
                        border: 1px solid ${labelColor}40;
                        color: ${labelColor};
                        padding: 4px 8px;
                        border-radius: 12px;
                        font-size: 10px;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        gap: 4px;
                        transition: all 0.2s ease;
                        cursor: pointer;
                        user-select: none;
                        white-space: nowrap;
                    " onmouseover="this.style.background='${labelColor}25'; this.style.transform='translateY(-1px)'" 
                       onmouseout="this.style.background='linear-gradient(135deg, ${labelColor}15, ${labelColor}08)'; this.style.transform='translateY(0)'">
                        <span style="
                            width: 6px; 
                            height: 6px; 
                            border-radius: 50%; 
                            background: ${labelColor};
                            flex-shrink: 0;
                            box-shadow: 0 0 3px ${labelColor}50;
                        "></span>
                        <span>${this.escapeHtml(labelName)}</span>
                    </div>
                `;
            }).join('');
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error renderizando etiquetas del contacto:', error);
            return `
                <div style="
                    color: #ef4444;
                    font-size: 12px;
                    padding: 8px;
                    text-align: center;
                    background: rgba(239, 68, 68, 0.1);
                    border-radius: 8px;
                    border: 1px solid rgba(239, 68, 68, 0.2);
                ">Error cargando etiquetas</div>
            `;
        }
    }

    /**
     * Obtener etiquetas reales usando el MISMO método que el topbar
     */
    async getContactLabelsFromWhatsApp(contact) {
        try {
            // Usar EXACTAMENTE el mismo método que funciona en el topbar
            if (!window.SimpleLabelsBridge || !window.SimpleLabelsBridge.getLabels) {
                return [];
            }
            
            
            // Obtener TODAS las etiquetas (mismo método del topbar)
            const allLabels = await window.SimpleLabelsBridge.getLabels();
            
            if (!allLabels || allLabels.length === 0) {
                return [];
            }
            
            
            // TODO: Filtrar etiquetas que corresponden al contacto
            // Por ahora, retornamos las etiquetas que ya están en el contacto
            // En el futuro, aquí podríamos verificar qué etiquetas tiene realmente este contacto
            
            return contact.labels || [];
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error obteniendo etiquetas del contacto:', error);
            return [];
        }
    }

    /**
     * Actualizar etiquetas de un contacto en tiempo real
     */
    async updateContactLabels(contactId) {
        try {
            const contact = this.contacts.find(c => c.id === contactId);
            if (!contact) return;
            
            // Obtener etiquetas actualizadas
            const updatedLabels = await this.getContactLabelsFromWhatsApp(contact);
            contact.labels = updatedLabels;
            
            // Re-renderizar las etiquetas en la card
            const labelsContainer = document.getElementById(`labels-${contactId}`);
            if (labelsContainer) {
                labelsContainer.innerHTML = this.renderContactLabels(contact);
            }
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error actualizando etiquetas del contacto:', error);
        }
    }

    /**
     * Escape HTML seguro
     */
    escapeHtml(text) {
        try {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        } catch (e) {
            return String(text || '');
        }
    }

    /**
     * FUNCIONALIDADES DE DRAG & DROP
     */
    async setupKanbanFunctionality() {
        try {
            
            // Configurar drag & drop
            this.setupDragAndDrop();
            
            // Configurar event listeners
            this.setupEventListeners();
            
            // Exponer métodos globalmente
            window.enhancedKanban = this;

            // Overrides de estilos para estabilidad (evitar blur en hover)
            try {
                const existingOverrides = document.getElementById('enhanced-kanban-overrides');
                if (existingOverrides) existingOverrides.remove();
                const overrides = document.createElement('style');
                overrides.id = 'enhanced-kanban-overrides';
                overrides.textContent = `
                    /* Evitar blur/filters en botones de acción para mejorar la interacción */
                    .modern-btn, .action-btn, .reminder-btn {
                        -webkit-backdrop-filter: none !important;
                        backdrop-filter: none !important;
                        filter: none !important;
                    }
                    /* Asegurar clics confiables sobre decoraciones internas */
                    .modern-btn > div, .action-btn > div { pointer-events: none !important; }
                    .modern-btn span, .action-btn span { pointer-events: none !important; }
                `;
                document.head.appendChild(overrides);
            } catch (cssErr) {
            }
            
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error configurando funcionalidades:', error);
        }
    }

    setupDragAndDrop() {
        
        // Asegurar que los métodos estén disponibles globalmente
        if (!window.enhancedKanban) {
            window.enhancedKanban = this;
        }
        
        // Bind methods to ensure 'this' context
        this.handleDragStart = this.handleDragStart.bind(this);
        this.handleDragEnd = this.handleDragEnd.bind(this);
        this.handleDragOver = this.handleDragOver.bind(this);
        this.handleDragLeave = this.handleDragLeave.bind(this);
        this.handleDrop = this.handleDrop.bind(this);
        
        // CSS para efectos visuales mejorados
        const dragStyles = document.createElement('style');
        dragStyles.id = 'enhanced-kanban-drag-styles';
        dragStyles.textContent = `
            /* Estilos para contact cards */
            .contact-card {
                pointer-events: auto !important;
                backface-visibility: hidden;
                -webkit-backface-visibility: hidden;
            }
            
            .contact-card:hover {
                transform: translateY(-2px) scale(1.01) !important;
                box-shadow: 0 4px 12px rgba(0,0,0,0.12) !important;
                border-color: #3b82f6 !important;
                z-index: 10 !important;
            }
            
            .contact-card.dragging {
                opacity: 0.8 !important;
                transform: rotate(2deg) scale(0.98) !important;
                z-index: 1000 !important;
                cursor: grabbing !important;
                box-shadow: 0 8px 25px rgba(16, 185, 129, 0.3) !important;
                border-color: #10b981 !important;
                background: linear-gradient(145deg, #f0fdf4 0%, #dcfce7 100%) !important;
            }
            
            /* Estilos para columnas */
            .kanban-column {
                transition: all 0.3s ease !important;
            }
            
            .kanban-column.drag-over {
                border-color: #10b981 !important;
                border-width: 3px !important;
                transform: scale(1.01) !important;
                box-shadow: 0 8px 25px rgba(16, 185, 129, 0.2) !important;
            }
            
            .kanban-column.drag-over .column-body {
                background: linear-gradient(145deg, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0.03) 100%) !important;
                border: 2px dashed #10b981 !important;
                border-radius: 12px !important;
            }
            
            .kanban-column.drag-over .column-header {
                background: linear-gradient(135deg, #10b981, #059669) !important;
                box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3) !important;
            }
            
            /* Indicadores de drag */
            .kanban-column.drag-indicator {
                animation: dragPulse 2s infinite;
            }
            
            @keyframes dragPulse {
                0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
                50% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0.1); }
                100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
            }
            
            /* Scrollbar personalizado */
            .column-body::-webkit-scrollbar {
                width: 6px;
            }
            
            .column-body::-webkit-scrollbar-track {
                background: #1f2937;
                border-radius: 3px;
            }
            
            .column-body::-webkit-scrollbar-thumb {
                background: #4b5563;
                border-radius: 3px;
            }
            
            .column-body::-webkit-scrollbar-thumb:hover {
                background: #6b7280;
            }
        `;
        
        // Remover estilos anteriores si existen
        const existing = document.getElementById('enhanced-kanban-drag-styles');
        if (existing) existing.remove();
        
        document.head.appendChild(dragStyles);
        
    }

    handleDragStart(event) {
        
        const card = event.target.closest('.contact-card');
        if (!card) return;
        
        this.draggedElement = card;
        card.classList.add('dragging');
        
        // Datos para el drag
        const contactId = card.dataset.contactId;
        const contactName = card.dataset.contactName;
        const sourceColumnType = card.dataset.columnType;
        
        const dragData = {
            contactId,
            contactName,
            sourceColumn: sourceColumnType
        };
        
        // Doble almacenamiento para garantizar que funcione
        try {
            event.dataTransfer.setData('text/plain', JSON.stringify(dragData));
            event.dataTransfer.effectAllowed = 'move';
        } catch (e) {
        }
        
        // Fallback: almacenar globalmente
        window.currentDragData = dragData;
        this.isDragging = true;
        
        // Añadir indicadores visuales a las columnas disponibles
        setTimeout(() => {
            const columns = document.querySelectorAll('.kanban-column');
            columns.forEach(col => {
                const columnType = col.dataset.columnType;
                const labelName = col.dataset.labelName;
                
                // Solo destacar columnas diferentes a la origen
                if (columnType !== sourceColumnType) {
                    col.classList.add('drag-indicator');
                }
            });
        }, 50);
        
        // Hacer el cursor más visual
        card.style.cursor = 'grabbing';
        
    }

    handleDragOver(event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        
        const column = event.target.closest('.kanban-column');
        if (column && !column.classList.contains('drag-over')) {
            // Limpiar drag-over de otras columnas
            document.querySelectorAll('.kanban-column').forEach(col => {
                col.classList.remove('drag-over');
            });
            
            // Añadir drag-over a la columna actual
            column.classList.add('drag-over');
            
            // Efecto visual adicional
            const columnBody = column.querySelector('.column-body');
            if (columnBody) {
                columnBody.style.background = 'linear-gradient(145deg, rgba(16, 185, 129, 0.05) 0%, rgba(16, 185, 129, 0.02) 100%)';
            }
        }
    }
    
    handleDragLeave(event) {
        const column = event.target.closest('.kanban-column');
        if (column) {
            // Solo remover si realmente salimos de la columna
            const rect = column.getBoundingClientRect();
            const x = event.clientX;
            const y = event.clientY;
            
            if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
                column.classList.remove('drag-over');
                
                const columnBody = column.querySelector('.column-body');
                if (columnBody) {
                    columnBody.style.background = 'linear-gradient(145deg, #1f2937 0%, #111827 100%)';
                }
            }
        }
    }

    async handleDrop(event, targetLabel) {
        event.preventDefault();
        event.stopPropagation();
        
        try {
            // Obtener datos del drag
            let data;
            try {
                const dataText = event.dataTransfer.getData('text/plain');
                if (dataText) {
                    data = JSON.parse(dataText);
                }
            } catch (e) {
            }
            
            // Fallback: usar datos almacenados globalmente
            if (!data && window.currentDragData) {
                data = window.currentDragData;
            }
            
            if (!data || !data.contactId) {
                return;
            }
            
            const { contactId, contactName, sourceColumn } = data;
            
            
            // Limpiar efectos visuales
            this.cleanupDragEffects();
            
            // Si es la misma columna, no hacer nada
            if (sourceColumn === targetLabel) {
                return;
            }
            
            // SISTEMA BÁSICO: Actualizar contacto localmente y guardar en localStorage
            await this.updateContactLabelBasic(contactId, contactName, sourceColumn, targetLabel);
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en drop:', error);
            this.showNotification('Error al mover contacto', 'error');
        } finally {
            this.cleanupDragEffects();
            this.isDragging = false;
            // Limpiar datos temporales
            window.currentDragData = null;
        }
    }
    
    // SISTEMA BÁSICO: Actualizar etiqueta del contacto y guardar en localStorage
    async updateContactLabelBasic(contactId, contactName, sourceColumn, targetLabel) {
        try {
            
            // 1. Encontrar el contacto
            const contact = this.contacts.find(c => c.id === contactId);
            if (!contact) {
                console.error('[EnhancedKanban] ❌ Contacto no encontrado:', contactId);
                this.showNotification('Contacto no encontrado', 'error');
                return false;
            }
            
            // 2. Actualizar etiquetas del contacto
            if (!contact.labels) contact.labels = [];
            
            // Remover etiqueta anterior
            if (sourceColumn !== 'all') {
                contact.labels = contact.labels.filter(l => l.name !== sourceColumn);
            }
            
            // Añadir nueva etiqueta
            if (targetLabel !== 'all') {
                const labelInfo = this.labels.find(l => l.name === targetLabel);
                if (labelInfo && !contact.labels.some(l => l.name === targetLabel)) {
                    contact.labels.push({
                        name: targetLabel,
                        color: labelInfo.color || '#3b82f6'
                    });
                }
            }
            
            // 3. Guardar en localStorage
            await this.saveContactsToLocalStorage();
            
            // 4. Mostrar feedback
            this.showNotification(`✅ ${contactName} movido a ${targetLabel}`, 'success', 3000);
            
            // 5. Re-renderizar inmediatamente
            setTimeout(() => {
                this.refreshColumns();
            }, 100);
            
            return true;
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en actualización básica:', error);
            this.showNotification(`❌ Error moviendo ${contactName}`, 'error');
            return false;
        }
    }
    
    // Guardar contactos en localStorage
    async saveContactsToLocalStorage() {
        try {
            const storageKey = 'kanban_contacts_data';
            const dataToSave = {
                contacts: this.contacts,
                timestamp: Date.now(),
                version: '1.0'
            };
            
            localStorage.setItem(storageKey, JSON.stringify(dataToSave));
            return true;
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error guardando en localStorage:', error);
            return false;
        }
    }
    
    // Cargar contactos desde localStorage
    async loadContactsFromLocalStorage() {
        try {
            const storageKey = 'kanban_contacts_data';
            const stored = localStorage.getItem(storageKey);
            
            if (stored) {
                const data = JSON.parse(stored);
                if (data.contacts && Array.isArray(data.contacts)) {
                    return data.contacts;
                }
            }
            
            return null;
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error cargando desde localStorage:', error);
            return null;
        }
    }
    
    cleanupDragEffects() {
        // Limpiar todas las clases y estilos de drag
        document.querySelectorAll('.kanban-column').forEach(col => {
            col.classList.remove('drag-over', 'drag-indicator');
            const columnBody = col.querySelector('.column-body');
            if (columnBody) {
                columnBody.style.background = 'linear-gradient(145deg, #1f2937 0%, #111827 100%)';
            }
        });
        
        document.querySelectorAll('.contact-card').forEach(card => {
            card.classList.remove('dragging');
            card.style.cursor = 'grab';
        });
        
        if (this.draggedElement) {
            this.draggedElement.classList.remove('dragging');
            this.draggedElement = null;
        }
    }
    
    async processLabelChangeSimple(contactId, contactName, sourceColumn, targetLabel) {
        try {
            
            // Encontrar el contacto
            const contact = this.contacts.find(c => c.id === contactId);
            if (!contact) {
                throw new Error('Contacto no encontrado');
            }
            
            // Actualizar etiquetas localmente (cambio visual inmediato)
            if (!contact.labels) contact.labels = [];
            
            // Remover etiqueta anterior
            if (sourceColumn !== 'all') {
                contact.labels = contact.labels.filter(l => l.name !== sourceColumn);
            }
            
            // Añadir nueva etiqueta
            if (targetLabel !== 'all') {
                const labelInfo = this.labels.find(l => l.name === targetLabel);
                if (labelInfo && !contact.labels.some(l => l.name === targetLabel)) {
                    contact.labels.push({
                        name: targetLabel,
                        color: labelInfo.color || '#3b82f6'
                    });
                }
            }
            
            // Re-renderizar columnas para mostrar el cambio inmediatamente
            await this.refreshColumns();
            
            // Intentar aplicar en WhatsApp (en background)
            this.applyLabelChangeInBackground(contactId, contactName, sourceColumn, targetLabel);
            
            this.showNotification(`✅ ${contactName} movido a ${targetLabel}`, 'success');
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en cambio simple:', error);
            this.showNotification(`❌ Error moviendo ${contactName}`, 'error');
        }
    }
    
    async applyLabelChangeInBackground(contactId, contactName, sourceColumn, targetLabel) {
        try {
            // Intentar aplicar el cambio en WhatsApp usando SimpleLabelsBridge
            if (window.SimpleLabelsBridge) {
                if (targetLabel !== 'all' && window.SimpleLabelsBridge.applyLabelToContact) {
                    await window.SimpleLabelsBridge.applyLabelToContact(contactId, targetLabel);
                }
                if (sourceColumn !== 'all' && window.SimpleLabelsBridge.removeLabelFromContact) {
                    await window.SimpleLabelsBridge.removeLabelFromContact(contactId, sourceColumn);
                }
            }
        } catch (error) {
            // No mostrar error al usuario, el cambio visual ya se hizo
        }
    }

    handleDragEnd(event) {
        
        // Limpiar efectos visuales
        document.querySelectorAll('.kanban-column').forEach(col => {
            col.classList.remove('drag-over', 'drag-indicator');
            const columnBody = col.querySelector('.column-body');
            if (columnBody) {
                columnBody.style.background = 'linear-gradient(145deg, #1f2937 0%, #111827 100%)';
            }
        });
        
        document.querySelectorAll('.contact-card').forEach(card => {
            card.classList.remove('dragging');
            card.style.cursor = 'grab';
        });
        
        this.draggedElement = null;
        this.isDragging = false;
        
    }

    async processLabelChange(contactId, contactName, sourceColumn, targetLabel) {
        try {
            
            // Mostrar indicador de carga
            this.showLoadingIndicator(`Moviendo ${contactName}...`);
            
            if (targetLabel === 'all') {
                // Mover a "Todos los contactos" = quitar etiqueta actual
                await this.removeContactLabel(contactId, sourceColumn);
            } else {
                // Aplicar nueva etiqueta en WhatsApp
                await this.applyLabelToContact(contactId, contactName, targetLabel);
                
                // Si venía de una etiqueta específica, quitarla
                if (sourceColumn !== 'all') {
                    await this.removeContactLabel(contactId, sourceColumn);
                }
            }
            
            // Actualizar datos locales
            await this.updateContactLabels(contactId, targetLabel, sourceColumn);
            
            // Refrescar el kanban
            await this.refreshColumns();
            
            // Ocultar indicador
            this.hideLoadingIndicator();
            
            // Mostrar notificación de éxito
            this.showNotification(`✅ ${contactName} movido exitosamente`, 'success');
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error procesando cambio de etiqueta:', error);
            this.hideLoadingIndicator();
            this.showNotification(`❌ Error moviendo ${contactName}`, 'error');
        }
    }

    async applyLabelToContact(contactId, contactName, labelName) {
        try {
            
            // Método 1: Usar SimpleLabelsBridge si está disponible
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.applyLabelToContact === 'function') {
                const success = await window.SimpleLabelsBridge.applyLabelToContact(contactId, labelName);
                if (success) {
                    return;
                }
            }
            
            // Método 2: Usar la API de WPP si está disponible
            if (window.WPP && window.WPP.whatsapp && window.WPP.whatsapp.LabelStore) {
                await this.applyLabelViaWPP(contactId, labelName);
                return;
            }
            
            // Método 3: Simulación DOM (fallback)
            await this.applyLabelViaDOM(contactName, labelName);
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error aplicando etiqueta:', error);
            throw error;
        }
    }

    async applyLabelViaWPP(contactId, labelName) {
        try {
            const LabelStore = window.WPP.whatsapp.LabelStore;
            const ChatStore = window.WPP.whatsapp.ChatStore;
            
            // Buscar la etiqueta
            const label = LabelStore.models.find(l => l.name === labelName);
            if (!label) {
                throw new Error(`Etiqueta "${labelName}" no encontrada`);
            }
            
            // Buscar el chat
            const chat = ChatStore.models.find(c => c.id._serialized.includes(contactId));
            if (!chat) {
                throw new Error(`Chat no encontrado para contactId: ${contactId}`);
            }
            
            // Aplicar etiqueta
            await chat.addLabel(label);
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en WPP:', error);
            throw error;
        }
    }

    async applyLabelViaDOM(contactName, labelName) {
        try {
            
            // Buscar el contacto en la lista de chats
            const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div');
            let targetChat = null;
            
            for (const chat of chatElements) {
                const nameEl = chat.querySelector('span[title]');
                if (nameEl && nameEl.getAttribute('title') === contactName) {
                    targetChat = chat;
                    break;
                }
            }
            
            if (!targetChat) {
                throw new Error(`Chat no encontrado para ${contactName}`);
            }
            
            // Hacer click derecho para abrir menú contextual
            const contextEvent = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: 100,
                clientY: 100
            });
            targetChat.dispatchEvent(contextEvent);
            
            // Esperar a que aparezca el menú
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Buscar opción de etiquetas
            const menuItems = document.querySelectorAll('div[role="button"], li[role="button"]');
            let labelsOption = null;
            
            for (const item of menuItems) {
                if (item.textContent.toLowerCase().includes('etiqueta') || 
                    item.textContent.toLowerCase().includes('label')) {
                    labelsOption = item;
                    break;
                }
            }
            
            if (labelsOption) {
                labelsOption.click();
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Buscar la etiqueta específica
                const labelButtons = document.querySelectorAll('div[role="button"], li[role="button"]');
                for (const btn of labelButtons) {
                    if (btn.textContent.trim() === labelName) {
                        btn.click();
                        break;
                    }
                }
            }
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error en DOM:', error);
            throw error;
        }
    }

    async removeContactLabel(contactId, labelName) {
        try {
            
            // Similar a applyLabelToContact pero para remover
            if (window.SimpleLabelsBridge && typeof window.SimpleLabelsBridge.removeLabelFromContact === 'function') {
                await window.SimpleLabelsBridge.removeLabelFromContact(contactId, labelName);
                return;
            }
            
            // Fallback con WPP o DOM
            // Implementación similar a applyLabelViaWPP/DOM pero para remover
            
        } catch (error) {
            console.error('[EnhancedKanban] ❌ Error removiendo etiqueta:', error);
        }
    }

    // Continúa en el próximo bloque...
    
    calculateStats() {
        return {
            totalContacts: this.contacts.length,
            activeReminders: this.reminders.filter(r => r.status === 'active').length,
            totalLabels: this.labels.length
        };
    }

    darkenColor(color, percent) {
        // Implementación para oscurecer un color
        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.max(0, Math.min(255, (num >> 16) - amt));
        const G = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) - amt));
        const B = Math.max(0, Math.min(255, (num & 0x0000FF) - amt));
        return "#" + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }

    lightenColor(color, percent) {
        // Implementación para aclarar un color
        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.max(0, Math.min(255, (num >> 16) + amt));
        const G = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) + amt));
        const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
        return "#" + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
    }

    hexToRgba(hex, alpha) {
        // Convertir hex a rgba
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // [CONTINUARÁ EN SIGUIENTE BLOQUE CON MODALES Y FUNCIONALIDADES ADICIONALES...]
}

// Exponer la clase globalmente
window.EnhancedKanbanCRM = EnhancedKanbanCRM;

// Función global para forzar actualización de contactos
window.actualizarContactosKanban = async function() {
    try {
        
        if (window.enhancedKanban && window.enhancedKanban.forceContactsRefresh) {
            await window.enhancedKanban.forceContactsRefresh();
        } else {
        }
        
    } catch (error) {
        console.error('❌ [MANUAL] Error actualizando contactos:', error);
    }
};

// Función global para debug de contactos en IndexedDB
window.debugContactosIndexedDB = async function() {
    try {
        
        const db = await new Promise((resolve, reject) => {
            const request = indexedDB.open("model-storage");
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
        
        const allContacts = await new Promise((resolve, reject) => {
            const transaction = db.transaction(['contact'], 'readonly');
            const store = transaction.objectStore('contact');
            const request = store.getAll();
            
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        
        const validContacts = allContacts.filter(contact => {
            if (!contact || !contact.id) return false;
            const isGroup = contact.id.includes('@g.us') || contact.isGroup;
            const isMyContact = contact.isMe || contact.isSelf;
            const isStatusBroadcast = contact.id.includes('status@broadcast');
            return !isGroup && !isMyContact && !isStatusBroadcast;
        });
        
        // Mostrar una muestra de contactos válidos en la consola para depuración
        try {
            console.table(validContacts.slice(0, 5).map(c => ({
                name: c.name || c.pushname || 'Sin nombre',
                id: c.id,
                hasLabels: Array.isArray(c.labels) && c.labels.length > 0
            })));
        } catch (_) {
            /* noop */
        }

        return {
            total: allContacts.length,
            valid: validContacts.length,
            sample: validContacts.slice(0, 5)
        };
        
    } catch (error) {
        console.error('❌ [DEBUG] Error:', error);
        return { error: error.message };
    }
};

// Función global para sincronizar etiquetas del kanban con el topbar
window.sincronizarEtiquetasKanban = async function() {
    try {
        
        if (!window.enhancedKanban) {
            return false;
        }
        
        // Usar EXACTAMENTE el mismo método que funciona en el topbar
        if (!window.SimpleLabelsBridge || !window.SimpleLabelsBridge.getLabels) {
            console.error('❌ [SYNC] SimpleLabelsBridge no disponible');
            return false;
        }
        
        // Obtener etiquetas del topbar (método exitoso)
        const topbarLabels = await window.SimpleLabelsBridge.getLabels();
        
        // Actualizar etiquetas en el kanban
        window.enhancedKanban.labels = topbarLabels;
        
        // Re-procesar contactos con etiquetas actualizadas
        await window.enhancedKanban.forceContactsRefresh();
        
        return true;
        
    } catch (error) {
        console.error('❌ [SYNC] Error sincronizando etiquetas:', error);
        return false;
    }
};

// Función global para debug de etiquetas en el kanban
window.debugEtiquetasKanban = async function() {
    try {
        
        if (!window.enhancedKanban) {
            return { error: 'Kanban no inicializado' };
        }
        
        // Verificar etiquetas del topbar
        let topbarLabels = [];
        if (window.SimpleLabelsBridge && window.SimpleLabelsBridge.getLabels) {
            topbarLabels = await window.SimpleLabelsBridge.getLabels();
        }
        
        // Verificar etiquetas del kanban
        const kanbanLabels = window.enhancedKanban.labels || [];
        
        // Verificar etiquetas en contactos
        const contactsWithLabels = window.enhancedKanban.contacts.filter(c => 
            c.labels && Array.isArray(c.labels) && c.labels.length > 0
        );
        
        const debug = {
            topbar: {
                disponible: !!window.SimpleLabelsBridge,
                etiquetas: topbarLabels.length,
                nombres: topbarLabels.map(l => l.name)
            },
            kanban: {
                etiquetas: kanbanLabels.length,
                nombres: kanbanLabels.map(l => l.name)
            },
            contactos: {
                total: window.enhancedKanban.contacts.length,
                conEtiquetas: contactsWithLabels.length,
                muestra: contactsWithLabels.slice(0, 3).map(c => ({
                    nombre: c.name,
                    etiquetas: c.labels.map(l => l.name)
                }))
            }
        };
        
        return debug;
        
    } catch (error) {
        console.error('❌ [DEBUG-ETIQUETAS] Error:', error);
        return { error: error.message };
    }
};

// Función global para re-renderizar el kanban manualmente
window.reRenderizarKanban = async function() {
    try {
        
        if (!window.enhancedKanban) {
            return false;
        }
        
        // Forzar re-renderizado completo
        await window.enhancedKanban.render();
        return true;
        
    } catch (error) {
        console.error('❌ [RENDER] Error re-renderizando kanban:', error);
        return false;
    }
};

// Función global para test completo del kanban
window.testCompletoKanban = async function() {
    try {
        
        const results = {
            kanbanExists: !!window.enhancedKanban,
            contactsLoaded: 0,
            labelsLoaded: 0,
            topbarSynced: false,
            renderTest: false
        };
        
        if (!window.enhancedKanban) {
            console.error('❌ [TEST-KANBAN] Kanban no está inicializado');
            return results;
        }
        
        // Test 1: Verificar contactos
        results.contactsLoaded = window.enhancedKanban.contacts.length;
        
        // Test 2: Verificar etiquetas
        results.labelsLoaded = window.enhancedKanban.labels.length;
        
        // Test 3: Sincronizar con topbar
        if (window.SimpleLabelsBridge) {
            try {
                await window.sincronizarEtiquetasKanban();
                results.topbarSynced = true;
            } catch (e) {
            }
        }
        
        // Test 4: Re-renderizar
        try {
            await window.reRenderizarKanban();
            results.renderTest = true;
        } catch (e) {
            console.error('❌ [TEST-KANBAN] Error re-renderizando:', e);
        }
        
        // Resultado final
        const success = results.contactsLoaded > 0 && results.renderTest;
        console.table(results);
        
        return results;
        
    } catch (error) {
        console.error('❌ [TEST-KANBAN] Error en test completo:', error);
        return { error: error.message };
    }
};

// MÉTODOS AUXILIARES PARA RECORDATORIOS
if (window.EnhancedKanbanCRM) {
    Object.assign(window.EnhancedKanbanCRM.prototype, {
        
        // Formatear fecha corta para el badge
        formatDateShort(dateStr) {
            const date = new Date(dateStr + 'T00:00:00');
            const today = new Date();
            const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
            
            // Normalizar fechas para comparación
            const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
            const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
            const tomorrowOnly = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());
            
            if (dateOnly.getTime() === todayOnly.getTime()) {
                return 'Hoy';
            } else if (dateOnly.getTime() === tomorrowOnly.getTime()) {
                return 'Mañana';
            } else {
                return date.toLocaleDateString('es-ES', { 
                    day: 'numeric', 
                    month: 'short' 
                });
            }
        },

        // Mostrar detalles de recordatorios
        showReminderDetails(contactId) {
            try {
                const contact = this.contacts.find(c => c.id === contactId);
                const activeReminders = this.reminders.filter(r => r.contactId === contactId && r.status === 'active');
                
                if (!contact || activeReminders.length === 0) {
                    return;
                }

                const modal = document.createElement('div');
                modal.className = 'enhanced-modal reminder-details-modal';
                modal.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0,0,0,0.8);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 10000;
                    backdrop-filter: blur(5px);
                `;

                modal.innerHTML = `
                    <div class="modal-content" style="
                        background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
                        border-radius: 16px;
                        padding: 24px;
                        max-width: 500px;
                        width: 90%;
                        max-height: 90vh;
                        overflow-y: auto;
                        border: 1px solid #334155;
                        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
                    ">
                        <div class="modal-header" style="
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            margin-bottom: 20px;
                            padding-bottom: 16px;
                            border-bottom: 1px solid #334155;
                        ">
                            <h3 style="
                                color: #f8fafc;
                                font-size: 18px;
                                font-weight: 700;
                                margin: 0;
                                display: flex;
                                align-items: center;
                                gap: 8px;
                            ">
                                📅 Recordatorios de ${contact.name}
                            </h3>
                            <button class="close-modal" onclick="this.closest('.enhanced-modal').remove()" style="
                                background: #ef4444;
                                border: none;
                                color: white;
                                width: 32px;
                                height: 32px;
                                border-radius: 50%;
                                cursor: pointer;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                font-size: 16px;
                            ">✕</button>
                        </div>
                        
                        <div class="reminders-list" style="
                            display: flex;
                            flex-direction: column;
                            gap: 12px;
                        ">
                            ${activeReminders.map((reminder, index) => {
                                const reminderDate = new Date(`${reminder.date}T${reminder.time}`);
                                const now = new Date();
                                const isOverdue = reminderDate < now;
                                const timeRemaining = this.getTimeRemaining(reminderDate);
                                
                                return `
                                    <div class="reminder-item" style="
                                        background: ${isOverdue ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.1)'};
                                        border: 1px solid ${isOverdue ? 'rgba(239, 68, 68, 0.3)' : 'rgba(59, 130, 246, 0.3)'};
                                        border-radius: 8px;
                                        padding: 16px;
                                    ">
                                        <div style="
                                            display: flex;
                                            justify-content: space-between;
                                            align-items: flex-start;
                                            margin-bottom: 8px;
                                        ">
                                            <h4 style="
                                                color: #f8fafc;
                                                margin: 0;
                                                font-size: 16px;
                                                font-weight: 600;
                                            ">${reminder.title}</h4>
                                            <span style="
                                                background: ${this.getPriorityColor(reminder.priority)};
                                                color: white;
                                                font-size: 11px;
                                                padding: 3px 8px;
                                                border-radius: 10px;
                                                font-weight: 600;
                                            ">${this.getPriorityLabel(reminder.priority)}</span>
                                        </div>
                                        
                                        ${reminder.description ? `
                                            <p style="
                                                color: #94a3b8;
                                                margin: 0 0 12px 0;
                                                font-size: 14px;
                                                line-height: 1.4;
                                            ">${reminder.description}</p>
                                        ` : ''}
                                        
                                        <div style="
                                            display: flex;
                                            justify-content: space-between;
                                            align-items: center;
                                            font-size: 13px;
                                        ">
                                            <div style="color: #e2e8f0;">
                                                📅 ${this.formatDate(reminder.date)} ⏰ ${reminder.time}
                                            </div>
                                            <div style="
                                                color: ${isOverdue ? '#ef4444' : '#22c55e'};
                                                font-weight: 600;
                                            ">
                                                ${isOverdue ? '🔴 Vencido' : timeRemaining}
                                            </div>
                                        </div>
                                        
                                        <div style="
                                            display: flex;
                                            gap: 8px;
                                            margin-top: 12px;
                                        ">
                                            <button onclick="window.enhancedKanban?.completeReminder?.('${reminder.id}')" style="
                                                background: #22c55e;
                                                color: white;
                                                border: none;
                                                padding: 6px 12px;
                                                border-radius: 6px;
                                                font-size: 12px;
                                                cursor: pointer;
                                                flex: 1;
                                            ">✅ Completar</button>
                                            <button onclick="window.enhancedKanban?.editReminder?.('${reminder.id}')" style="
                                                background: #3b82f6;
                                                color: white;
                                                border: none;
                                                padding: 6px 12px;
                                                border-radius: 6px;
                                                font-size: 12px;
                                                cursor: pointer;
                                                flex: 1;
                                            ">✏️ Editar</button>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                        
                        <div style="
                            display: flex;
                            gap: 12px;
                            margin-top: 20px;
                            justify-content: center;
                        ">
                            <button onclick="window.enhancedKanban?.showReminderModal?.('${contactId}')" style="
                                background: #3b82f6;
                                color: white;
                                border: none;
                                padding: 10px 20px;
                                border-radius: 8px;
                                font-size: 14px;
                                cursor: pointer;
                                display: flex;
                                align-items: center;
                                gap: 6px;
                            ">
                                ➕ Nuevo Recordatorio
                            </button>
                        </div>
                    </div>
                `;

                document.body.appendChild(modal);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error mostrando detalles de recordatorios:', error);
            }
        },

        // Obtener tiempo restante
        getTimeRemaining(targetDate) {
            const now = new Date();
            const timeDiff = targetDate - now;
            
            if (timeDiff <= 0) return 'Vencido';
            
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
            
            if (days > 0) return `🗓️ ${days} día${days > 1 ? 's' : ''}`;
            if (hours > 0) return `⏰ ${hours}h ${minutes}m`;
            return `⏰ ${minutes} min`;
        },

        // Obtener color de prioridad
        getPriorityColor(priority) {
            switch (priority) {
                case 'high': return '#ef4444';
                case 'medium': return '#f59e0b';
                case 'low': return '#22c55e';
                default: return '#6b7280';
            }
        },

        // Obtener etiqueta de prioridad
        getPriorityLabel(priority) {
            switch (priority) {
                case 'high': return '🔴 Alta';
                case 'medium': return '🟡 Media';
                case 'low': return '🟢 Baja';
                default: return '⚪ Normal';
            }
        },

        // Completar recordatorio
        async completeReminder(reminderId) {
            try {
                const reminderIndex = this.reminders.findIndex(r => r.id === reminderId);
                if (reminderIndex !== -1) {
                    this.reminders[reminderIndex].status = 'completed';
                    this.reminders[reminderIndex].completedAt = new Date().toISOString();
                    
                    await this.saveRemindersToStorage();
                    this.showNotification('✅ Recordatorio completado', 'success');
                    
                    // Cerrar modal y actualizar kanban
                    document.querySelector('.reminder-details-modal')?.remove();
                    await this.refreshColumns();
                }
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error completando recordatorio:', error);
                this.showNotification('❌ Error completando recordatorio', 'error');
            }
        },

        // Editar recordatorio (abre el modal de creación con datos precargados)
        async editReminder(reminderId) {
            try {
                const reminder = this.reminders.find(r => r.id === reminderId);
                if (!reminder) return;

                // Cerrar modal actual
                document.querySelector('.reminder-details-modal')?.remove();

                // Abrir modal de edición (reutilizar el modal de creación)
                await this.showReminderModal(reminder.contactId);

                // Precargar datos después de un breve delay
                setTimeout(() => {
                    const modal = document.querySelector('.reminder-modal');
                    if (modal) {
                        modal.querySelector('#reminderTitle').value = reminder.title;
                        modal.querySelector('#reminderDescription').value = reminder.description || '';
                        modal.querySelector('#reminderTime').value = reminder.time;
                        modal.querySelector('#selectedDate').value = reminder.date;
                        modal.querySelector(`[data-priority="${reminder.priority}"]`)?.click();
                        modal.querySelector('#reminderType').value = reminder.type;

                        // Actualizar calendario para mostrar fecha seleccionada
                        const calendarDay = modal.querySelector(`[data-date="${reminder.date}"]`);
                        if (calendarDay) {
                            calendarDay.click();
                        }

                        // Cambiar texto del botón
                        const saveBtn = modal.querySelector('.save-reminder-btn');
                        if (saveBtn) {
                            saveBtn.textContent = '✏️ Actualizar Recordatorio';
                            saveBtn.setAttribute('data-edit-id', reminderId);
                        }
                    }
                }, 100);

            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error editando recordatorio:', error);
            }
        }
    });
} 