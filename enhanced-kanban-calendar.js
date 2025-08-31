/**
 * ENHANCED KANBAN CALENDAR - SISTEMA DE CALENDARIO MEJORADO
 * Interfaz de agendamiento con calendario visual
 */

// Extensión de la clase EnhancedKanbanCRM con funcionalidades de calendario
if (window.EnhancedKanbanCRM) {
    
    /**
     * SISTEMA DE CALENDARIO Y AGENDAMIENTO MEJORADO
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
                        📅 Fecha seleccionada: <span class="selected-date-text">${this.formatDate(currentDateStr)}</span>
                    </div>
                </div>`;
            
            return calendarHTML;
        },

        // Método para formatear fecha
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

        // Modal de recordatorio mejorado
        async showReminderModal(contactId) {
            try {
                
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) {
                    this.showNotification('❌ Contacto no encontrado', 'error');
                    return;
                }

                // Verificar recordatorios existentes
                const existingReminders = this.reminders.filter(r => r.contactId === contactId && r.status === 'active') || [];
                
                const modal = document.createElement('div');
                modal.className = 'enhanced-modal reminder-modal calendar-modal';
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

                // Generar calendario
                const calendarHTML = this.generateCalendarHTML();
                const currentTime = new Date().toTimeString().slice(0,5);
                
                modal.innerHTML = `
                    <div class="modal-content" style="
                        background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
                        border-radius: 16px;
                        padding: 24px;
                        max-width: 600px;
                        width: 90%;
                        max-height: 95vh;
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
                                📅 Agendar Recordatorio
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
                            <div style="flex: 1;">
                                <div style="color: #f8fafc; font-weight: 600; font-size: 16px;">${contact.name}</div>
                                ${contact.phone ? `<div style="color: #94a3b8; font-size: 14px;">${contact.phone}</div>` : ''}
                            </div>
                            ${existingReminders.length > 0 ? `
                                <div style="
                                    background: rgba(34, 197, 94, 0.2);
                                    color: #22c55e;
                                    padding: 4px 8px;
                                    border-radius: 12px;
                                    font-size: 12px;
                                    font-weight: 600;
                                ">
                                    ${existingReminders.length} recordatorio${existingReminders.length > 1 ? 's' : ''}
                                </div>
                            ` : ''}
                        </div>

                        <!-- Calendario Visual -->
                        ${calendarHTML}
                        
                        <form class="reminder-form">
                            <div class="form-group" style="margin-bottom: 16px;">
                                <label style="
                                    display: block;
                                    color: #f8fafc;
                                    font-weight: 600;
                                    margin-bottom: 8px;
                                    font-size: 14px;
                                ">📝 Título del recordatorio</label>
                                <input type="text" 
                                       id="reminderTitle" 
                                       placeholder="Ej: Llamar para seguimiento de propuesta"
                                       style="
                                    width: 100%;
                                    background: #1e293b;
                                    border: 1px solid #334155;
                                    border-radius: 8px;
                                    padding: 12px;
                                    color: #e2e8f0;
                                    font-size: 14px;
                                ">
                            </div>
                            
                            <div class="form-group" style="margin-bottom: 16px;">
                                <label style="
                                    display: block;
                                    color: #f8fafc;
                                    font-weight: 600;
                                    margin-bottom: 8px;
                                    font-size: 14px;
                                ">📄 Descripción</label>
                                <textarea id="reminderDescription" 
                                          placeholder="Detalles sobre el recordatorio, objetivos del contacto, etc..."
                                          rows="3"
                                          style="
                                    width: 100%;
                                    background: #1e293b;
                                    border: 1px solid #334155;
                                    border-radius: 8px;
                                    padding: 12px;
                                    color: #e2e8f0;
                                    font-size: 14px;
                                    resize: vertical;
                                "></textarea>
                            </div>
                            
                            <div class="time-priority-grid" style="
                                display: grid;
                                grid-template-columns: 1fr 1fr;
                                gap: 16px;
                                margin-bottom: 20px;
                            ">
                                <div class="form-group">
                                    <label style="
                                        display: block;
                                        color: #f8fafc;
                                        font-weight: 600;
                                        margin-bottom: 8px;
                                        font-size: 14px;
                                    ">⏰ Hora</label>
                                    <input type="time" 
                                           id="reminderTime"
                                           value="${currentTime}"
                                           style="
                                        width: 100%;
                                        background: #1e293b;
                                        border: 1px solid #334155;
                                        border-radius: 8px;
                                        padding: 12px;
                                        color: #e2e8f0;
                                        font-size: 14px;
                                    ">
                                </div>
                                
                                <div class="form-group">
                                    <label style="
                                        display: block;
                                        color: #f8fafc;
                                        font-weight: 600;
                                        margin-bottom: 8px;
                                        font-size: 14px;
                                    ">⭐ Prioridad</label>
                                    <div style="display: flex; gap: 4px;">
                                        <button type="button" class="priority-btn" data-priority="low" style="
                                            flex: 1;
                                            background: #22c55e;
                                            color: white;
                                            border: none;
                                            padding: 8px 4px;
                                            border-radius: 6px;
                                            font-size: 11px;
                                            cursor: pointer;
                                            opacity: 0.6;
                                            transition: all 0.2s;
                                        ">🟢 Baja</button>
                                        <button type="button" class="priority-btn active" data-priority="medium" style="
                                            flex: 1;
                                            background: #f59e0b;
                                            color: white;
                                            border: none;
                                            padding: 8px 4px;
                                            border-radius: 6px;
                                            font-size: 11px;
                                            cursor: pointer;
                                            opacity: 1;
                                            transition: all 0.2s;
                                        ">🟡 Media</button>
                                        <button type="button" class="priority-btn" data-priority="high" style="
                                            flex: 1;
                                            background: #ef4444;
                                            color: white;
                                            border: none;
                                            padding: 8px 4px;
                                            border-radius: 6px;
                                            font-size: 11px;
                                            cursor: pointer;
                                            opacity: 0.6;
                                            transition: all 0.2s;
                                        ">🔴 Alta</button>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="form-group" style="margin-bottom: 20px;">
                                <label style="
                                    display: block;
                                    color: #f8fafc;
                                    font-weight: 600;
                                    margin-bottom: 8px;
                                    font-size: 14px;
                                ">🔔 Tipo de recordatorio</label>
                                <select id="reminderType" style="
                                    width: 100%;
                                    background: #1e293b;
                                    border: 1px solid #334155;
                                    border-radius: 8px;
                                    padding: 12px;
                                    color: #e2e8f0;
                                    font-size: 14px;
                                ">
                                    <option value="notification">📱 Notificación del navegador</option>
                                    <option value="popup">🔔 Popup en el CRM</option>
                                    <option value="visual">👁️ Indicador visual en contacto</option>
                                </select>
                            </div>

                            <!-- Recordatorios existentes -->
                            ${existingReminders.length > 0 ? `
                                <div class="existing-reminders" style="
                                    background: rgba(34, 197, 94, 0.1);
                                    border: 1px solid rgba(34, 197, 94, 0.3);
                                    border-radius: 8px;
                                    padding: 12px;
                                    margin-bottom: 20px;
                                ">
                                    <h5 style="
                                        color: #22c55e;
                                        margin: 0 0 8px 0;
                                        font-size: 14px;
                                        font-weight: 600;
                                    ">📋 Recordatorios programados (${existingReminders.length})</h5>
                                    ${existingReminders.map(reminder => `
                                        <div style="
                                            background: rgba(34, 197, 94, 0.1);
                                            border-radius: 6px;
                                            padding: 8px;
                                            margin-bottom: 6px;
                                            font-size: 12px;
                                            color: #e2e8f0;
                                        ">
                                            <strong>${reminder.title}</strong><br>
                                            📅 ${reminder.date} ⏰ ${reminder.time}
                                        </div>
                                    `).join('')}
                                </div>
                            ` : ''}
                            
                            <div class="form-actions" style="
                                display: flex;
                                gap: 12px;
                                justify-content: flex-end;
                            ">
                                <button type="button" class="cancel-btn" onclick="this.closest('.enhanced-modal').remove()" style="
                                    background: #6b7280;
                                    color: white;
                                    border: none;
                                    padding: 12px 24px;
                                    border-radius: 8px;
                                    font-size: 14px;
                                    cursor: pointer;
                                    transition: background 0.2s;
                                ">Cancelar</button>
                                <button type="button" class="save-reminder-btn" data-contact-id="${contactId}" style="
                                    background: #3b82f6;
                                    color: white;
                                    border: none;
                                    padding: 12px 24px;
                                    border-radius: 8px;
                                    font-size: 14px;
                                    cursor: pointer;
                                    display: flex;
                                    align-items: center;
                                    gap: 6px;
                                    transition: background 0.2s;
                                ">
                                    📅 Crear Recordatorio
                                </button>
                            </div>
                        </form>
                    </div>
                `;
                
                document.body.appendChild(modal);
                
                // Configurar event listeners del modal mejorado
                this.setupCalendarModalEvents(modal, contactId);
                
            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error abriendo modal de agendamiento:', error);
                this.showNotification('❌ Error abriendo agendamiento', 'error');
            }
        },

        // Event listeners para el modal con calendario
        setupCalendarModalEvents(modal, contactId) {
            // Selección de días del calendario
            const calendarDays = modal.querySelectorAll('.calendar-day:not(.past)');
            calendarDays.forEach(day => {
                day.addEventListener('click', (e) => {
                    // Remover selección anterior
                    calendarDays.forEach(d => {
                        d.style.background = d.classList.contains('today') ? 
                            '#3b82f6' : 'rgba(248, 250, 252, 0.1)';
                    });
                    
                    // Seleccionar nuevo día
                    e.target.style.background = '#22c55e';
                    e.target.style.color = 'white';
                    
                    // Actualizar fecha seleccionada
                    const selectedDate = e.target.dataset.date;
                    modal.querySelector('#selectedDate').value = selectedDate;
                    modal.querySelector('.selected-date-text').textContent = this.formatDate(selectedDate);
                });
            });

            // Navegación del calendario
            const prevBtn = modal.querySelector('.prev-month');
            const nextBtn = modal.querySelector('.next-month');
            const calendarWidget = modal.querySelector('.calendar-widget');

            prevBtn.addEventListener('click', () => {
                const header = modal.querySelector('[data-current-year]');
                let year = parseInt(header.dataset.currentYear);
                let month = parseInt(header.dataset.currentMonth);
                
                month--;
                if (month < 0) {
                    month = 11;
                    year--;
                }

                // No permitir navegar a meses pasados
                const now = new Date();
                if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth())) {
                    return;
                }
                
                const newCalendarHTML = this.generateCalendarHTML(year, month);
                calendarWidget.outerHTML = newCalendarHTML;
                this.setupCalendarModalEvents(modal, contactId); // Re-setup events
            });

            nextBtn.addEventListener('click', () => {
                const header = modal.querySelector('[data-current-year]');
                let year = parseInt(header.dataset.currentYear);
                let month = parseInt(header.dataset.currentMonth);
                
                month++;
                if (month > 11) {
                    month = 0;
                    year++;
                }
                
                const newCalendarHTML = this.generateCalendarHTML(year, month);
                calendarWidget.outerHTML = newCalendarHTML;
                this.setupCalendarModalEvents(modal, contactId); // Re-setup events
            });

            // Botones de prioridad
            const priorityBtns = modal.querySelectorAll('.priority-btn');
            priorityBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    priorityBtns.forEach(b => {
                        b.classList.remove('active');
                        b.style.opacity = '0.6';
                    });
                    btn.classList.add('active');
                    btn.style.opacity = '1';
                });
            });

            // Botón guardar
            const saveBtn = modal.querySelector('.save-reminder-btn');
            saveBtn.addEventListener('click', () => this.saveReminderFromCalendar(contactId, modal));

            // Hover effects
            calendarDays.forEach(day => {
                day.addEventListener('mouseenter', (e) => {
                    if (!e.target.classList.contains('past')) {
                        e.target.style.transform = 'scale(1.1)';
                    }
                });
                day.addEventListener('mouseleave', (e) => {
                    e.target.style.transform = 'scale(1)';
                });
            });
        },

        // Guardar recordatorio desde el calendario
        async saveReminderFromCalendar(contactId, modal) {
            try {
                const title = modal.querySelector('#reminderTitle').value.trim();
                const description = modal.querySelector('#reminderDescription').value.trim();
                const selectedDate = modal.querySelector('#selectedDate').value;
                const time = modal.querySelector('#reminderTime').value;
                const type = modal.querySelector('#reminderType').value;
                const priority = modal.querySelector('.priority-btn.active').dataset.priority;
                const editId = modal.querySelector('.save-reminder-btn').getAttribute('data-edit-id');

                if (!title || !selectedDate || !time) {
                    this.showNotification('❌ Complete el título, fecha y hora', 'error');
                    return;
                }

                // Validar que la fecha no sea en el pasado (excepto si es edición)
                const selectedDateTime = new Date(`${selectedDate}T${time}`);
                const now = new Date();
                if (!editId && selectedDateTime <= now) {
                    this.showNotification('❌ No puedes agendar en el pasado', 'error');
                    return;
                }

                if (editId) {
                    // Editar recordatorio existente
                    const reminderIndex = this.reminders.findIndex(r => r.id === editId);
                    if (reminderIndex !== -1) {
                        this.reminders[reminderIndex] = {
                            ...this.reminders[reminderIndex],
                            title,
                            description,
                            date: selectedDate,
                            time,
                            type,
                            priority,
                            updatedAt: new Date().toISOString()
                        };
                        
                        await this.saveRemindersToStorage();
                        this.scheduleReminder(this.reminders[reminderIndex]);
                        
                        modal.remove();
                        this.showNotification(`✅ Recordatorio actualizado para ${this.formatDate(selectedDate)} a las ${time}`, 'success');
                    }
                } else {
                    // Crear nuevo recordatorio
                    const reminder = {
                        id: this.generateReminderId(),
                        contactId,
                        title,
                        description,
                        date: selectedDate,
                        time,
                        type,
                        priority,
                        status: 'active',
                        createdAt: new Date().toISOString()
                    };

                    this.reminders.push(reminder);
                    await this.saveRemindersToStorage();
                    this.scheduleReminder(reminder);

                    modal.remove();
                    this.showNotification(`✅ Recordatorio agendado para ${this.formatDate(selectedDate)} a las ${time}`, 'success');
                }

                // Actualizar visual del kanban
                await this.refreshColumns();

            } catch (error) {
                console.error('[EnhancedKanban] ❌ Error guardando recordatorio:', error);
                this.showNotification('❌ Error guardando recordatorio', 'error');
            }
        }
    });
}
