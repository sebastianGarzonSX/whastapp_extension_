/**
 * KANBAN DRAG & DROP FIX - Parche para asegurar que el drag & drop funcione
 * Script para reparar y mejorar la funcionalidad de arrastrar y soltar
 */


// Función para arreglar el drag & drop del kanban
function fixKanbanDragDrop() {
    try {
        // Verificar que el kanban esté disponible
        if (!window.enhancedKanban) {
            return false;
        }


        // Patch 1: Asegurar que los métodos estén bound correctamente
        const kanban = window.enhancedKanban;
        
        kanban.handleDragStart = function(event) {
            
            const card = event.target.closest('.contact-card');
            if (!card) {
                return;
            }
            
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
            
            event.dataTransfer.setData('text/plain', JSON.stringify(dragData));
            event.dataTransfer.effectAllowed = 'move';
            this.isDragging = true;
            
            // Añadir indicadores visuales
            setTimeout(() => {
                const columns = document.querySelectorAll('.kanban-column');
                columns.forEach(col => {
                    const columnType = col.dataset.columnType;
                    if (columnType !== sourceColumnType) {
                        col.classList.add('drag-indicator');
                    }
                });
            }, 50);
            
        }.bind(kanban);

        kanban.handleDragOver = function(event) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            
            const column = event.target.closest('.kanban-column');
            if (column && !column.classList.contains('drag-over')) {
                // Limpiar otras columnas
                document.querySelectorAll('.kanban-column').forEach(col => {
                    col.classList.remove('drag-over');
                });
                
                // Añadir estado a columna actual
                column.classList.add('drag-over');
                
                const columnBody = column.querySelector('.column-body');
                if (columnBody) {
                    columnBody.style.background = 'linear-gradient(145deg, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0.03) 100%)';
                }
            }
        }.bind(kanban);

        kanban.handleDragLeave = function(event) {
            const column = event.target.closest('.kanban-column');
            if (column) {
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
        }.bind(kanban);

        kanban.handleDrop = function(event, targetLabel) {
            event.preventDefault();
            event.stopPropagation();
            
            try {
                const dataText = event.dataTransfer.getData('text/plain');
                if (!dataText) {
                    return;
                }
                
                const data = JSON.parse(dataText);
                const { contactId, contactName, sourceColumn } = data;
                
                console.log('[DragFix] 🎯 Drop ejecutado (patched):', targetLabel);
                
                // Limpiar efectos visuales
                this.cleanupDragEffects();
                
                // Si es la misma columna, no hacer nada
                if (sourceColumn === targetLabel) {
                    return;
                }
                
                // Feedback inmediato
                this.showNotification(`Moviendo ${contactName}...`, 'info', 2000);
                
                console.log(`[DragFix] 📋 Moviendo "${contactName}" de "${sourceColumn}" a "${targetLabel}"`);
                
                // Procesar cambio
                this.processLabelChangeVisual(contactId, contactName, sourceColumn, targetLabel);
                
            } catch (error) {
                console.error('[DragFix] ❌ Error en drop:', error);
                this.showNotification('Error al mover contacto', 'error');
            } finally {
                this.cleanupDragEffects();
                this.isDragging = false;
            }
        }.bind(kanban);

        kanban.handleDragEnd = function(event) {
            
            this.cleanupDragEffects();
            this.draggedElement = null;
            this.isDragging = false;
        }.bind(kanban);

        // Patch 2: Función de limpieza mejorada
        kanban.cleanupDragEffects = function() {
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
        }.bind(kanban);

        // Patch 3: Función de cambio visual rápido
        kanban.processLabelChangeVisual = function(contactId, contactName, sourceColumn, targetLabel) {
            try {
                
                // Encontrar el contacto
                const contact = this.contacts.find(c => c.id === contactId);
                if (!contact) {
                    this.showNotification('Contacto no encontrado', 'error');
                    return;
                }
                
                // Actualizar etiquetas localmente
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
                
                // Re-renderizar inmediatamente
                this.refreshColumns().then(() => {
                    this.showNotification(`✅ ${contactName} movido a ${targetLabel}`, 'success');
                });
                
                // Intentar aplicar en WhatsApp en background
                if (window.SimpleLabelsBridge) {
                    setTimeout(() => {
                        this.applyLabelChangeInBackground(contactId, contactName, sourceColumn, targetLabel);
                    }, 500);
                }
                
            } catch (error) {
                console.error('[DragFix] ❌ Error en cambio visual:', error);
                this.showNotification(`❌ Error moviendo ${contactName}`, 'error');
            }
        }.bind(kanban);

        // Patch 4: Re-activar drag & drop en todas las cards
        function reactivateDragDrop() {
            const cards = document.querySelectorAll('.contact-card');
            
            cards.forEach(card => {
                // Asegurar que sean draggable
                card.draggable = true;
                card.style.cursor = 'grab';
                
                // Remover event listeners antiguos
                card.removeEventListener('dragstart', kanban.handleDragStart);
                card.removeEventListener('dragend', kanban.handleDragEnd);
                
                // Añadir event listeners nuevos
                card.addEventListener('dragstart', kanban.handleDragStart);
                card.addEventListener('dragend', kanban.handleDragEnd);
            });
            
            // Reactivar drop zones
            const dropZones = document.querySelectorAll('.column-body');
            
            dropZones.forEach(zone => {
                const column = zone.closest('.kanban-column');
                const columnType = column?.dataset.columnType;
                const labelName = column?.dataset.labelName || columnType;
                
                if (labelName) {
                    zone.removeEventListener('drop', kanban.handleDrop);
                    zone.removeEventListener('dragover', kanban.handleDragOver);
                    zone.removeEventListener('dragleave', kanban.handleDragLeave);
                    
                    zone.addEventListener('drop', (e) => kanban.handleDrop(e, labelName));
                    zone.addEventListener('dragover', kanban.handleDragOver);
                    zone.addEventListener('dragleave', kanban.handleDragLeave);
                }
            });
        }

        // Ejecutar reactivación
        reactivateDragDrop();

        // Observer para reactivar cuando se añadan nuevas cards
        const observer = new MutationObserver((mutations) => {
            let needsReactivation = false;
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === 1 && 
                            (node.classList?.contains('contact-card') || 
                             node.querySelector?.('.contact-card'))) {
                            needsReactivation = true;
                        }
                    });
                }
            });
            
            if (needsReactivation) {
                setTimeout(reactivateDragDrop, 100);
            }
        });

        // Observer para el kanban board
        const kanbanBoard = document.getElementById('kanbanBoard');
        if (kanbanBoard) {
            observer.observe(kanbanBoard, {
                childList: true,
                subtree: true
            });
        }

        return true;

    } catch (error) {
        console.error('[DragFix] ❌ Error aplicando parches:', error);
        return false;
    }
}

// Función para ejecutar el parche automáticamente
function autoFixDragDrop() {
    if (window.enhancedKanban && window.enhancedKanban.isInitialized) {
        fixKanbanDragDrop();
    } else {
        setTimeout(autoFixDragDrop, 1000);
    }
}

// Función global para aplicar manualmente
window.fixKanbanDragDrop = fixKanbanDragDrop;

// Auto-ejecutar el parche
setTimeout(autoFixDragDrop, 2000);

