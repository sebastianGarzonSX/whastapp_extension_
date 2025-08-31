/**
 * BRIDGE DE CONTACTOS USANDO INDEXEDDB (MÉTODO ACTUALIZADO 2024/2025)
 * Basado en métodos exitosos como WhatsAppGroupContactExport
 * WhatsApp ahora almacena contactos en IndexedDB, no en ContactStore
 */

(function() {
  'use strict';


  const CONFIG = {
    debug: true,
    dbName: "model-storage",
    contactCol: "contact",
    chatCol: "chat",
    groupCol: "participant"
  };

  // Funciones de logging
  const log = (...args) => {
    if (CONFIG.debug) {
    }
  };

  const warn = (...args) => {
  };

  const error = (...args) => {
    console.error('[ContactsBridge]', ...args);
  };

  let db = null;

  /**
   * Abrir conexión a IndexedDB de WhatsApp
   */
  async function openConnection() {
    if (!db) {
      try {
        db = await new Promise((resolve, reject) => {
          const request = indexedDB.open(CONFIG.dbName);
          request.onerror = (event) => {
            reject(event);
          };
          request.onsuccess = (event) => {
            resolve(event.target.result);
          };
        });
        log('✅ Conexión a IndexedDB establecida');
      } catch (err) {
        error('❌ Error conectando a IndexedDB:', err);
        throw err;
      }
    }
    return db;
  }

  /**
   * Función auxiliar para promisificar operaciones de IndexedDB
   */
  async function promisifyCollection(collection, query, count) {
    const database = await openConnection();
    return new Promise((resolve, reject) => {
      try {
        const request = database.transaction(collection).objectStore(collection).getAll(query, count);
        
        request.onerror = (event) => {
          reject(event);
        };
        request.onsuccess = (event) => {
          resolve(event.target.result);
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * MÉTODO PRINCIPAL: Obtener contactos desde IndexedDB (método actualizado)
   */
  async function getContacts() {
    try {
      log('📦 Obteniendo contactos desde IndexedDB...');
      
      const contacts = [];
      
      // Acceder directamente a IndexedDB como lo hacen los proyectos exitosos
      const allContacts = await promisifyCollection(CONFIG.contactCol);
      
      if (!allContacts || allContacts.length === 0) {
        warn('⚠️ No se encontraron contactos en IndexedDB');
        return [];
      }

      log(`✅ ${allContacts.length} contactos encontrados en IndexedDB`);
      
      // Procesar cada contacto
      allContacts.forEach(contact => {
        try {
          // Filtrar contactos válidos (no grupos, no mi propio número)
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
            const labels = extractContactLabels(contact);
            
            contacts.push({
              id: contact.id || `contact_${Date.now()}_${Math.random()}`,
              name: contact.name || contact.pushname || contact.verifiedName || contact.formattedName || 'Sin nombre',
              phone: phoneNumber,
              profilePic: contact.profilePicThumb?.eurl || contact.profilePic || '',
              labels: labels,
              lastSeen: contact.presence?.t || null,
              isVerified: contact.verifiedLevel > 0,
              source: 'indexeddb',
              status: determineContactStatus(labels),
              createdAt: new Date().toISOString()
            });
          }
        } catch (contactError) {
          warn('⚠️ Error procesando contacto individual:', contactError);
        }
      });
      
      log(`✅ ${contacts.length} contactos procesados desde IndexedDB`);
      return contacts.sort((a, b) => a.name.localeCompare(b.name));
      
    } catch (err) {
      error('❌ Error obteniendo contactos desde IndexedDB:', err);
      return [];
    }
  }

  /**
   * Extraer etiquetas del contacto
   */
  function extractContactLabels(contact) {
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
  function determineContactStatus(labels) {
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
   * Obtener contactos filtrados por etiqueta específica
   */
  async function getContactsByLabel(labelName) {
    try {
      log(`📋 Obteniendo contactos con etiqueta: ${labelName}`);
      
      const allContacts = await getContacts();
      const filtered = allContacts.filter(contact => {
        return contact.labels.some(label => 
          label.name.toLowerCase().includes(labelName.toLowerCase())
        );
      });
      
      log(`✅ ${filtered.length} contactos encontrados con etiqueta "${labelName}"`);
      return filtered;
      
    } catch (err) {
      error('❌ Error filtrando contactos por etiqueta:', err);
      return [];
    }
  }

  /**
   * Obtener contactos clasificados por estado
   */
  async function getContactsClassified() {
    try {
      log('📊 Clasificando contactos por estado...');
      
      const allContacts = await getContacts();
      const classified = {
        todos: allContacts,
        nuevo: [],
        contactado: [],
        interesado: [],
        cliente: []
      };

      allContacts.forEach(contact => {
        const status = contact.status || 'todos';
        if (classified[status]) {
          classified[status].push(contact);
        }
      });

      log(`✅ Contactos clasificados: ${JSON.stringify(Object.keys(classified).map(key => `${key}: ${classified[key].length}`))}`);
      return classified;

    } catch (err) {
      error('❌ Error clasificando contactos:', err);
      return { todos: [], nuevo: [], contactado: [], interesado: [], cliente: [] };
    }
  }

  /**
   * Función de testing para verificar IndexedDB
   */
  async function testContactsBridge() {
    try {
      log('🧪 Testing ContactsBridge (IndexedDB)...');
      
      // Test de conexión a IndexedDB
      const database = await openConnection();
      if (!database) {
        return { error: 'No se pudo conectar a IndexedDB' };
      }
      
      // Test de obtención de contactos
      const contacts = await getContacts();
      const classified = await getContactsClassified();
      
      const testResult = {
        method: 'IndexedDB',
        database: CONFIG.dbName,
        totalContacts: contacts.length,
        classifiedCounts: Object.keys(classified).map(key => ({
          status: key,
          count: classified[key].length
        })),
        sampleContacts: contacts.slice(0, 3).map(c => ({
          name: c.name,
          phone: c.phone,
          labelsCount: c.labels.length,
          status: c.status,
          source: c.source
        }))
      };
      
      console.table(testResult.classifiedCounts);
      log('✅ Test completado:', testResult);
      
      return testResult;
      
    } catch (err) {
      error('❌ Error en test:', err);
      return { error: err.message };
    }
  }

  /**
   * Verificar si IndexedDB está disponible
   */
  function isReady() {
    return !!(window.indexedDB);
  }

  // Crear objeto global
  if (!window.SimpleContactsBridge) {
    window.SimpleContactsBridge = {
      getContacts,
      getContactsByLabel,
      getContactsClassified,
      testContactsBridge,
      isReady,
      version: '2.0.0-indexeddb'
    };
    
    log('✅ SimpleContactsBridge creado globalmente (IndexedDB)');
  }

  // Auto-test al cargar
  setTimeout(() => {
    if (window.indexedDB) {
      log('🔄 Ejecutando auto-test IndexedDB...');
      window.SimpleContactsBridge.testContactsBridge();
    } else {
      warn('⚠️ IndexedDB no disponible para auto-test');
    }
  }, 3000);

})(); 