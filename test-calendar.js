/**
 * SCRIPT DE PRUEBA PARA EL CALENDARIO DEL KANBAN
 * Ejecutar en la consola del navegador para probar la funcionalidad
 */

(function() {
    'use strict';
    
    
    // Función para probar el calendario
    function testCalendar() {
        try {
            // Verificar que el kanban esté disponible
            if (!window.enhancedKanban) {
                console.error('❌ EnhancedKanban no está disponible');
                return false;
            }
            
            
            // Verificar que el método showReminderModal esté disponible
            if (typeof window.enhancedKanban.showReminderModal !== 'function') {
                console.error('❌ showReminderModal no está disponible');
                return false;
            }
            
            
            // Verificar que el método generateCalendarHTML esté disponible
            if (typeof window.enhancedKanban.generateCalendarHTML !== 'function') {
                console.error('❌ generateCalendarHTML no está disponible');
                return false;
            }
            
            
            // Probar generación de calendario
            const calendarHTML = window.enhancedKanban.generateCalendarHTML();
            if (!calendarHTML || !calendarHTML.includes('calendar-widget')) {
                console.error('❌ Error generando HTML del calendario');
                return false;
            }
            
            
            // Crear un contacto de prueba
            const testContact = {
                id: 'test-contact-123',
                name: 'Contacto de Prueba',
                phone: '+1234567890',
                avatar: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMjQiIGN5PSIyNCIgcj0iMjQiIGZpbGw9IiMzYjgyZjYiLz4KPHN2ZyB4PSIxMiIgeT0iMTIiIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJ3aGl0ZSI+CjxwYXRoIGQ9Ik0xMiAxMkMxNC4yMDkxIDEyIDE2IDEwLjIwOTEgMTYgOEMxNiA1Ljc5MDg2IDE0LjIwOTEgNCAxMiA0QzkuNzkwODYgNCA4IDUuNzkwODYgOCA4QzggMTAuMjA5MSA5Ljc5MDg2IDEyIDEyIDEyWiIvPgo8cGF0aCBkPSJNMTIgMTRDMTAgMTQgOCAxNk04IDIwQzggMTggMTAgMTYgMTIgMTZDMTRbMTYgMTQgMTggMTYgMjBaIi8+Cjwvc3ZnPgo8L3N2Zz4K'
            };
            
            // Agregar contacto de prueba al kanban si no existe
            if (!window.enhancedKanban.contacts.find(c => c.id === testContact.id)) {
                window.enhancedKanban.contacts.push(testContact);
            }
            
            // Probar apertura del modal
            window.enhancedKanban.showReminderModal(testContact.id);
            
            // Verificar que el modal se haya creado
            setTimeout(() => {
                const modal = document.querySelector('.reminder-modal');
                if (!modal) {
                    console.error('❌ Modal no se creó');
                    return;
                }
                
                
                // Verificar que el calendario esté presente
                const calendar = modal.querySelector('.calendar-widget');
                if (!calendar) {
                    console.error('❌ Calendario no está presente en el modal');
                    return;
                }
                
                
                // Verificar elementos del calendario
                const calendarGrid = calendar.querySelector('.calendar-grid');
                const prevBtn = calendar.querySelector('.prev-month');
                const nextBtn = calendar.querySelector('.next-month');
                const selectedDateInfo = calendar.querySelector('.selected-date-info');
                
                if (!calendarGrid) {
                    console.error('❌ Grid del calendario no encontrado');
                    return;
                }
                
                if (!prevBtn || !nextBtn) {
                    console.error('❌ Botones de navegación no encontrados');
                    return;
                }
                
                if (!selectedDateInfo) {
                    console.error('❌ Información de fecha seleccionada no encontrada');
                    return;
                }
                
                
                // Probar selección de día
                const dayButtons = calendarGrid.querySelectorAll('.calendar-day:not(.past):not([disabled])');
                if (dayButtons.length > 0) {
                    const firstDay = dayButtons[0];
                    firstDay.click();
                    
                    setTimeout(() => {
                        const selectedDate = modal.querySelector('#selectedDate');
                        if (selectedDate && selectedDate.value) {
                        } else {
                            console.error('❌ Error en selección de día');
                        }
                    }, 100);
                }
                
                
            }, 500);
            
            return true;
            
        } catch (error) {
            console.error('❌ Error en prueba del calendario:', error);
            return false;
        }
    }
    
    // Función para limpiar modales de prueba
    function cleanupTestModals() {
        const modals = document.querySelectorAll('.reminder-modal');
        modals.forEach(modal => modal.remove());
    }
    
    // Exponer funciones globalmente
    window.testKanbanCalendar = testCalendar;
    window.cleanupTestModals = cleanupTestModals;
    
    
    // Auto-ejecutar prueba si se solicita
    if (window.location.search.includes('test=calendar')) {
        setTimeout(testCalendar, 2000);
    }
    
})(); 