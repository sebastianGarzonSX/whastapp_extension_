/**
 * ENHANCED KANBAN MODALS - SISTEMA DE MODALES Y FUNCIONALIDADES ADICIONALES
 * Recordatorios, Notas, Chat Directo y Storage
 */

// Extensión de la clase EnhancedKanbanCRM con modales y funcionalidades adicionales
if (window.EnhancedKanbanCRM) {
    
    /**
     * SISTEMA DE RECORDATORIOS Y AGENDAMIENTO
     */
    Object.assign(window.EnhancedKanbanCRM.prototype, {

        // Método para generar el HTML del calendario
        generateCalendarHTML(year = null, month = null) {
            const now = new Date();
            const currentMonth = month !== null ? month : now.getMonth();
            const currentYear = year !== null ? year : now.getFullYear();
            const today = now.getDate();
            const currentDateStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${today.toString().padStart(2, '0')}`;
            
            const monthNames = [
                'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
            ];
            
            const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
            const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
            
            let calendarHTML = `
                <div class="calendar-widget" style="
                    background: rgba(59, 130, 246, 0.1);
                    border: 1px solid rgba(59, 130, 246, 0.3);
                    border-radius: 12px;
                    padding: 16px;
                    margin-bottom: 20px;
                ">
                    <div class="calendar-header" style="
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 16px;
                        color: #f8fafc;
                        font-weight: 600;
                    ">
                        <button type="button" class="prev-month" data-year="${currentYear}" data-month="${currentMonth}" style="
                            background: rgba(59, 130, 246, 0.2);
                            border: none;
                            color: #f8fafc;
                            width: 32px;
                            height: 32px;
                            border-radius: 50%;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            transition: background 0.2s;
                        ">‹</button>
                        <h4 style="margin: 0; font-size: 16px;" data-current-year="${currentYear}" data-current-month="${currentMonth}">${monthNames[currentMonth]} ${currentYear}</h4>
                        <button type="button" class="next-month" data-year="${currentYear}" data-month="${currentMonth}" style="
                            background: rgba(59, 130, 246, 0.2);
                            border: none;
                            color: #f8fafc;
                            width: 32px;
                            height: 32px;
                            border-radius: 50%;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            transition: background 0.2s;
                        ">›</button>
                    </div>
                    
                    <div class="calendar-days-header" style="
                        display: grid;
                        grid-template-columns: repeat(7, 1fr);
                        gap: 4px;
                        margin-bottom: 8px;
                    ">
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Dom</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Lun</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Mar</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Mié</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Jue</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Vie</div>
                        <div style="text-align: center; color: #94a3b8; font-size: 12px; font-weight: 600; padding: 8px;">Sáb</div>
                    </div>
                    
                    <div class="calendar-grid" style="
                        display: grid;
                        grid-template-columns: repeat(7, 1fr);
                        gap: 4px;
                    ">`;
            
            // Celdas vacías antes del primer día del mes
            for (let i = 0; i < firstDayOfMonth; i++) {
                calendarHTML += '<div></div>';
            }
            
            // Días del mes
            for (let day = 1; day <= daysInMonth; day++) {
                const isToday = day === today && currentMonth === now.getMonth() && currentYear === now.getFullYear();
                const isPast = new Date(currentYear, currentMonth, day) < new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const dateValue = `${currentYear}-${(currentMonth + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
                
                calendarHTML += `
                    <button type="button" 
                            class="calendar-day ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}" 
                            data-date="${dateValue}"
                            style="
                        width: 32px;
                        height: 32px;
                        border: none;
                        border-radius: 6px;
                        cursor: ${isPast ? 'not-allowed' : 'pointer'};
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        font-size: 12px;
                        font-weight: 500;
                        transition: all 0.2s;
                        ${isToday ? 
                            'background: #3b82f6; color: white; font-weight: 700;' : 
                            isPast ? 
                                'background: rgba(100, 116, 139, 0.3); color: #64748b;' :
                                'background: rgba(248, 250, 252, 0.1); color: #f8fafc;'
                        }
                    " ${isPast ? 'disabled' : ''}>
                        ${day}
                    </button>`;
            }
            
            calendarHTML += `
                    </div>
                    <input type="hidden" id="selectedDate" value="${currentDateStr}">
                    <div class="selected-date-info" style="
                        margin-top: 12px;
                        padding: 8px;
                        background: rgba(34, 197, 94, 0.1);
                        border: 1px solid rgba(34, 197, 94, 0.3);
                        border-radius: 6px;
                        color: #22c55e;
                        font-size: 13px;
                        text-align: center;
                    ">
                        📅 Fecha seleccionada: <span class="selected-date-text">${this.formatDate ? this.formatDate(currentDateStr) : currentDateStr}</span>
                    </div>
                </div>`;
            
            return calendarHTML;
        },
        
        // showReminderModal se implementa en enhanced-kanban-calendar.js

        setupReminderModalEvents(modal, contactId) {
            // Eventos del calendario
            this.setupCalendarEvents(modal);
            
            // Botones de prioridad
            const priorityBtns = modal.querySelectorAll('.priority-btn');
            priorityBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    priorityBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    priorityBtns.forEach(b => b.style.opacity = '0.6');
                    btn.style.opacity = '1';
                });
            });

            // Botón guardar
            const saveBtn = modal.querySelector('.save-reminder-btn');
            saveBtn.addEventListener('click', () => this.saveReminder(contactId, modal));
        },

        setupCalendarEvents(modal) {
            // Eventos de navegación del calendario
            const prevBtn = modal.querySelector('.prev-month');
            const nextBtn = modal.querySelector('.next-month');
            
            if (prevBtn) {
                prevBtn.addEventListener('click', () => {
                    const header = modal.querySelector('.calendar-header h4');
                    const currentYear = parseInt(header.dataset.currentYear);
                    const currentMonth = parseInt(header.dataset.currentMonth);
                    
                    let newMonth = currentMonth - 1;
                    let newYear = currentYear;
                    
                    if (newMonth < 0) {
                        newMonth = 11;
                        newYear = currentYear - 1;
                    }
                    
                    this.updateCalendar(modal, newYear, newMonth);
                });
            }
            
            if (nextBtn) {
                nextBtn.addEventListener('click', () => {
                    const header = modal.querySelector('.calendar-header h4');
                    const currentYear = parseInt(header.dataset.currentYear);
                    const currentMonth = parseInt(header.dataset.currentMonth);
                    
                    let newMonth = currentMonth + 1;
                    let newYear = currentYear;
                    
                    if (newMonth > 11) {
                        newMonth = 0;
                        newYear = currentYear + 1;
                    }
                    
                    this.updateCalendar(modal, newYear, newMonth);
                });
            }
            
            // Eventos de selección de días
            const calendarGrid = modal.querySelector('.calendar-grid');
            if (calendarGrid) {
                calendarGrid.addEventListener('click', (e) => {
                    const dayBtn = e.target.closest('.calendar-day');
                    if (dayBtn && !dayBtn.disabled) {
                        // Remover selección anterior
                        modal.querySelectorAll('.calendar-day').forEach(day => {
                            day.style.background = '';
                            day.style.color = '';
                        });
                        
                        // Seleccionar día actual
                        dayBtn.style.background = '#3b82f6';
                        dayBtn.style.color = 'white';
                        
                        // Actualizar fecha seleccionada
                        const selectedDate = dayBtn.dataset.date;
                        const hiddenInput = modal.querySelector('#selectedDate');
                        if (hiddenInput) {
                            hiddenInput.value = selectedDate;
                        }
                        
                        // Actualizar texto de fecha seleccionada
                        const dateInfo = modal.querySelector('.selected-date-text');
                        if (dateInfo) {
                            dateInfo.textContent = this.formatDate(selectedDate);
                        }
                        
                        // Actualizar input de fecha
                        const dateInput = modal.querySelector('#reminderDate');
                        if (dateInput) {
                            dateInput.value = selectedDate;
                        }
                    }
                });
            }
        },

        updateCalendar(modal, year, month) {
            const calendarWidget = modal.querySelector('.calendar-widget');
            if (calendarWidget) {
                const newCalendarHTML = this.generateCalendarHTML(year, month);
                calendarWidget.outerHTML = newCalendarHTML;
                this.setupCalendarEvents(modal);
            }
        },

        formatDate(dateStr) {
            const date = new Date(dateStr + 'T00:00:00');
            const options = { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            };
            return date.toLocaleDateString('es-ES', options);
        },

        async saveReminder(contactId, modal) {
            try {
                const title = modal.querySelector('#reminderTitle').value.trim();
                const description = modal.querySelector('#reminderDescription').value.trim();
                const date = modal.querySelector('#selectedDate').value || modal.querySelector('#reminderDate').value;
                const time = modal.querySelector('#reminderTime').value;
                const type = modal.querySelector('#reminderType').value;
                const priority = modal.querySelector('.priority-btn.active').dataset.priority;

                if (!title || !date || !time) {
                    this.showNotification('❌ Complete todos los campos obligatorios', 'error');
                    return;
                }

                const reminder = {
                    id: this.generateReminderId(),
                    contactId,
                    title,
                    description,
                    date,
                    time,
                    type,
                    priority,
                    status: 'active',
                    createdAt: new Date().toISOString()
                };

                // Guardar en storage
                this.reminders.push(reminder);
                await this.saveRemindersToStorage();

                // Programar notificación
                this.scheduleReminder(reminder);

                modal.remove();
                this.showNotification('✅ Recordatorio creado exitosamente', 'success');

                // Actualizar visual del kanban
                await this.refreshColumns();

            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error guardando recordatorio:', error);
                this.showNotification('❌ Error guardando recordatorio', 'error');
            }
        },

        /**
         * SISTEMA DE NOTAS
         */
        async showNotesModal(contactId) {
            try {
                
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) {
                    this.showNotification('❌ Contacto no encontrado', 'error');
                    return;
                }

                const existingNotes = this.notes[contactId] || [];
                
                const modal = document.createElement('div');
                modal.className = 'enhanced-modal notes-modal';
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
                        max-width: 600px;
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
                                font-size: 20px;
                                font-weight: 700;
                                margin: 0;
                                display: flex;
                                align-items: center;
                                gap: 8px;
                            ">
                                📝 Notas del Contacto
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
                        
                        <div class="contact-info" style="
                            background: rgba(59, 130, 246, 0.1);
                            border: 1px solid rgba(59, 130, 246, 0.3);
                            border-radius: 8px;
                            padding: 12px;
                            margin-bottom: 20px;
                            display: flex;
                            align-items: center;
                            gap: 12px;
                        ">
                            <img src="${contact.avatar}" alt="${contact.name}" style="
                                width: 48px;
                                height: 48px;
                                border-radius: 50%;
                                border: 2px solid #3b82f6;
                            ">
                            <div>
                                <div style="color: #f8fafc; font-weight: 600; font-size: 16px;">${contact.name}</div>
                                ${contact.phone ? `<div style="color: #94a3b8; font-size: 14px;">${contact.phone}</div>` : ''}
                            </div>
                        </div>
                        
                        <!-- Nueva nota -->
                        <div class="new-note-section" style="
                            background: rgba(34, 197, 94, 0.1);
                            border: 1px solid rgba(34, 197, 94, 0.3);
                            border-radius: 8px;
                            padding: 16px;
                            margin-bottom: 20px;
                        ">
                            <h4 style="
                                color: #22c55e;
                                margin: 0 0 12px 0;
                                font-size: 16px;
                                font-weight: 600;
                            ">✏️ Agregar nueva nota</h4>
                            
                            <div style="margin-bottom: 12px;">
                                <input type="text" 
                                       id="noteTitle" 
                                       placeholder="Título de la nota..."
                                       style="
                                    width: 100%;
                                    background: #1e293b;
                                    border: 1px solid #334155;
                                    border-radius: 6px;
                                    padding: 10px;
                                    color: #e2e8f0;
                                    font-size: 14px;
                                    margin-bottom: 8px;
                                ">
                            </div>
                            
                            <div style="margin-bottom: 12px;">
                                <textarea id="noteContent" 
                                          placeholder="Escribe tu nota aquí..."
                                          rows="4"
                                          style="
                                    width: 100%;
                                    background: #1e293b;
                                    border: 1px solid #334155;
                                    border-radius: 6px;
                                    padding: 10px;
                                    color: #e2e8f0;
                                    font-size: 14px;
                                    resize: vertical;
                                "></textarea>
                            </div>
                            
                            <div style="display: flex; gap: 8px; justify-content: flex-end;">
                                <button class="add-note-btn" data-contact-id="${contactId}" style="
                                    background: #22c55e;
                                    color: white;
                                    border: none;
                                    padding: 8px 16px;
                                    border-radius: 6px;
                                    font-size: 14px;
                                    cursor: pointer;
                                    display: flex;
                                    align-items: center;
                                    gap: 6px;
                                ">
                                    💾 Guardar Nota
                                </button>
                            </div>
                        </div>
                        
                        <!-- Lista de notas existentes -->
                        <div class="existing-notes" style="
                            max-height: 400px;
                            overflow-y: auto;
                        ">
                            <h4 style="
                                color: #f8fafc;
                                margin: 0 0 16px 0;
                                font-size: 16px;
                                font-weight: 600;
                            ">📚 Notas existentes (${existingNotes.length})</h4>
                            
                            <div id="notesList">
                                ${existingNotes.length === 0 ? `
                                    <div style="
                                        text-align: center;
                                        color: #64748b;
                                        padding: 40px;
                                        font-style: italic;
                                    ">
                                        📝 No hay notas para este contacto
                                    </div>
                                ` : existingNotes.map(note => this.renderNoteItem(note)).join('')}
                            </div>
                        </div>
                    </div>
                `;
                
                document.body.appendChild(modal);
                
                // Configurar event listeners
                this.setupNotesModalEvents(modal, contactId);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error abriendo modal de notas:', error);
                this.showNotification('❌ Error abriendo notas', 'error');
            }
        },

        setupNotesModalEvents(modal, contactId) {
            const addNoteBtn = modal.querySelector('.add-note-btn');
            addNoteBtn.addEventListener('click', () => this.addNote(contactId, modal));
        },

        async addNote(contactId, modal) {
            try {
                const title = modal.querySelector('#noteTitle').value.trim();
                const content = modal.querySelector('#noteContent').value.trim();

                if (!title || !content) {
                    this.showNotification('❌ Complete el título y contenido de la nota', 'error');
                    return;
                }

                const note = {
                    id: this.generateNoteId(),
                    title,
                    content,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                // Guardar nota
                if (!this.notes[contactId]) {
                    this.notes[contactId] = [];
                }
                this.notes[contactId].unshift(note);
                await this.saveNotesToStorage();

                // Limpiar campos
                modal.querySelector('#noteTitle').value = '';
                modal.querySelector('#noteContent').value = '';

                // Actualizar lista
                const notesList = modal.querySelector('#notesList');
                notesList.innerHTML = this.notes[contactId].map(n => this.renderNoteItem(n)).join('');

                this.showNotification('✅ Nota guardada exitosamente', 'success');

                // Actualizar visual del kanban
                await this.refreshColumns();

            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error guardando nota:', error);
                this.showNotification('❌ Error guardando nota', 'error');
            }
        },

        renderNoteItem(note) {
            const date = new Date(note.createdAt).toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            return `
                <div class="note-item" style="
                    background: rgba(71, 85, 105, 0.3);
                    border: 1px solid #475569;
                    border-radius: 8px;
                    padding: 12px;
                    margin-bottom: 12px;
                ">
                    <div class="note-header" style="
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 8px;
                    ">
                        <h5 style="
                            color: #f8fafc;
                            font-size: 14px;
                            font-weight: 600;
                            margin: 0;
                        ">${note.title}</h5>
                        <span style="
                            color: #94a3b8;
                            font-size: 12px;
                        ">${date}</span>
                    </div>
                    <p style="
                        color: #e2e8f0;
                        font-size: 13px;
                        line-height: 1.4;
                        margin: 0;
                        white-space: pre-wrap;
                    ">${note.content}</p>
                </div>
            `;
        },

        /**
         * CHAT DIRECTO DE WHATSAPP
         */
        async openWhatsAppChat(contactId) {
            try {
                
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) {
                    this.showNotification('❌ Contacto no encontrado', 'error');
                    return;
                }

                // Mostrar overlay de WhatsApp
                this.showWhatsAppOverlay(contact);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error abriendo chat:', error);
                this.showNotification('❌ Error abriendo chat', 'error');
            }
        },

        showWhatsAppOverlay(contact) {
            const overlay = document.createElement('div');
            overlay.className = 'whatsapp-overlay';
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0,0,0,0.9);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10001;
                backdrop-filter: blur(8px);
            `;
            
            overlay.innerHTML = `
                <div class="whatsapp-chat-container" style="
                    background: linear-gradient(135deg, #25d366 0%, #128c7e 100%);
                    border-radius: 20px;
                    padding: 24px;
                    max-width: 500px;
                    width: 90%;
                    text-align: center;
                    color: white;
                    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
                ">
                    <div class="header" style="margin-bottom: 24px;">
                        <div style="font-size: 48px; margin-bottom: 16px;">💬</div>
                        <h2 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700;">
                            Chat Directo con WhatsApp
                        </h2>
                        <p style="margin: 0; opacity: 0.9; font-size: 16px;">
                            Conecta instantáneamente con ${contact.name}
                        </p>
                    </div>
                    
                    <div class="contact-card" style="
                        background: rgba(255,255,255,0.1);
                        border-radius: 12px;
                        padding: 16px;
                        margin-bottom: 24px;
                        display: flex;
                        align-items: center;
                        gap: 16px;
                    ">
                        <img src="${contact.avatar}" alt="${contact.name}" style="
                            width: 64px;
                            height: 64px;
                            border-radius: 50%;
                            border: 3px solid rgba(255,255,255,0.3);
                        ">
                        <div style="text-align: left;">
                            <div style="font-size: 18px; font-weight: 600; margin-bottom: 4px;">${contact.name}</div>
                            ${contact.phone ? `<div style="font-size: 14px; opacity: 0.8;">${contact.phone}</div>` : ''}
                        </div>
                    </div>
                    
                    <div class="quick-message" style="margin-bottom: 24px;">
                        <label style="
                            display: block;
                            margin-bottom: 8px;
                            font-weight: 600;
                            font-size: 14px;
                        ">💬 Mensaje rápido (opcional)</label>
                        <textarea id="quickMessage" 
                                  placeholder="Hola ${contact.name}, espero que estés bien..."
                                  rows="3"
                                  style="
                            width: 100%;
                            background: rgba(255,255,255,0.9);
                            border: none;
                            border-radius: 8px;
                            padding: 12px;
                            color: #333;
                            font-size: 14px;
                            resize: vertical;
                        "></textarea>
                    </div>
                    
                    <div class="action-buttons" style="
                        display: flex;
                        gap: 12px;
                        justify-content: center;
                    ">
                        <button class="close-overlay" onclick="this.closest('.whatsapp-overlay').remove()" style="
                            background: rgba(255,255,255,0.2);
                            color: white;
                            border: none;
                            padding: 12px 24px;
                            border-radius: 8px;
                            font-size: 14px;
                            cursor: pointer;
                            border: 2px solid transparent;
                        ">Cancelar</button>
                        
                        <button class="open-whatsapp" data-contact-phone="${contact.phone || ''}" style="
                            background: white;
                            color: #25d366;
                            border: none;
                            padding: 12px 24px;
                            border-radius: 8px;
                            font-size: 14px;
                            font-weight: 600;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            gap: 8px;
                            border: 2px solid rgba(255,255,255,0.3);
                        ">
                            <span>📱</span>
                            Abrir WhatsApp
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(overlay);
            
            // Event listener para abrir WhatsApp
            const openBtn = overlay.querySelector('.open-whatsapp');
            openBtn.addEventListener('click', () => {
                this.openWhatsAppWebDirect(contact, overlay.querySelector('#quickMessage').value);
                overlay.remove();
            });
        },

        async openWhatsAppWebDirect(contact, message = '') {
            try {
                if (contact.phone) {
                    // Método 1: URL directa de WhatsApp Web
                    const phoneNumber = contact.phone.replace(/[^\d]/g, '');
                    const encodedMessage = encodeURIComponent(message);
                    const whatsappUrl = `https://web.whatsapp.com/send?phone=${phoneNumber}&text=${encodedMessage}`;
                    
                    window.open(whatsappUrl, '_blank');
                } else {
                    // Método 2: Buscar en la lista de chats y hacer click
                    await this.findAndOpenChatInList(contact.name);
                }
                
                this.showNotification(`✅ Chat abierto con ${contact.name}`, 'success');
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error abriendo chat directo:', error);
                this.showNotification('❌ Error abriendo chat directo', 'error');
            }
        },

        async findAndOpenChatInList(contactName) {
            // Buscar el contacto en la lista de chats actual
            const chatElements = document.querySelectorAll('[data-testid="chat-list"] > div');
            
            for (const chat of chatElements) {
                const nameEl = chat.querySelector('span[title]');
                if (nameEl && nameEl.getAttribute('title') === contactName) {
                    chat.click();
                    return true;
                }
            }
            
            return false;
        },

        /**
         * FUNCIONES DE UTILIDAD Y STORAGE
         */
        generateReminderId() {
            return `reminder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        },

        generateNoteId() {
            return `note_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        },

        async saveRemindersToStorage() {
            try {
                const data = JSON.stringify(this.reminders);
                chrome.storage.local.set({ 'enhanced_kanban_reminders': data });
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error guardando recordatorios:', error);
            }
        },

        async loadReminders() {
            try {
                return new Promise((resolve) => {
                    chrome.storage.local.get(['enhanced_kanban_reminders'], (result) => {
                        if (result.enhanced_kanban_reminders) {
                            resolve(JSON.parse(result.enhanced_kanban_reminders));
                        } else {
                            resolve([]);
                        }
                    });
                });
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error cargando recordatorios:', error);
                return [];
            }
        },

        async saveNotesToStorage() {
            try {
                const data = JSON.stringify(this.notes);
                chrome.storage.local.set({ 'enhanced_kanban_notes': data });
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error guardando notas:', error);
            }
        },

        async loadNotes() {
            try {
                return new Promise((resolve) => {
                    chrome.storage.local.get(['enhanced_kanban_notes'], (result) => {
                        if (result.enhanced_kanban_notes) {
                            resolve(JSON.parse(result.enhanced_kanban_notes));
                        } else {
                            resolve({});
                        }
                    });
                });
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error cargando notas:', error);
                return {};
            }
        },

        scheduleReminder(reminder) {
            try {
                const reminderDate = new Date(`${reminder.date}T${reminder.time}`);
                const now = new Date();
                const timeDiff = reminderDate.getTime() - now.getTime();

                if (timeDiff > 0) {
                    setTimeout(() => {
                        this.triggerReminder(reminder);
                    }, timeDiff);
                    
                }
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error programando recordatorio:', error);
            }
        },

        triggerReminder(reminder) {
            try {

                switch (reminder.type) {
                    case 'notification':
                        if (Notification.permission === 'granted') {
                            new Notification(`📋 CRM Kanban - ${reminder.title}`, {
                                body: reminder.description,
                                icon: '/assets/icon48.png'
                            });
                        }
                        break;
                        
                    case 'popup':
                        this.showReminderPopup(reminder);
                        break;
                        
                    case 'whatsapp':
                        // Implementar mensaje automático si es necesario
                        break;
                }

                // Marcar como completado
                reminder.status = 'completed';
                this.saveRemindersToStorage();

            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error disparando recordatorio:', error);
            }
        },

        showReminderPopup(reminder) {
            const popup = document.createElement('div');
            popup.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: linear-gradient(135deg, #3b82f6, #1d4ed8);
                color: white;
                padding: 16px;
                border-radius: 12px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                z-index: 10002;
                max-width: 300px;
                animation: slideIn 0.3s ease;
            `;
            
            popup.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                    <strong style="font-size: 14px;">🔔 ${reminder.title}</strong>
                    <button onclick="this.parentElement.parentElement.remove()" style="
                        background: none; border: none; color: white; cursor: pointer; font-size: 16px;
                    ">✕</button>
                </div>
                <p style="margin: 0; font-size: 13px; opacity: 0.9;">${reminder.description}</p>
            `;
            
            document.body.appendChild(popup);
            
            // Auto-remover después de 8 segundos
            setTimeout(() => {
                if (popup.parentElement) popup.remove();
            }, 8000);
        }
    });
}

