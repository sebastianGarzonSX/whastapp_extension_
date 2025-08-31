-- =====================================================
-- CONFIGURACIÓN COMPLETA PARA WHATSAPP CRM EXTENSION
-- Ejecutar este script completo en Supabase SQL Editor
-- =====================================================

-- =====================================================
-- 0. LIMPIAR TABLAS EXISTENTES (si hay problemas)
-- =====================================================

-- Si tienes errores de columnas NOT NULL, ejecuta estas líneas primero:
DROP TABLE IF EXISTS message_logs CASCADE;
DROP TABLE IF EXISTS user_devices CASCADE; 
DROP TABLE IF EXISTS user_profiles CASCADE;
DROP TABLE IF EXISTS subscription_plans CASCADE;

-- =====================================================
-- 1. CREAR TABLAS PRINCIPALES
-- =====================================================

-- Tabla de planes de suscripción
CREATE TABLE IF NOT EXISTS subscription_plans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  description TEXT,
  price_monthly DECIMAL(10,2) DEFAULT 0,
  price_yearly DECIMAL(10,2) DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  features JSONB NOT NULL DEFAULT '{}',
  limits JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de usuarios extendida (perfiles)
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  phone TEXT,
  company TEXT,
  position TEXT,
  timezone TEXT DEFAULT 'UTC',
  language TEXT DEFAULT 'es',
  plan_id UUID REFERENCES subscription_plans(id),
  subscription_status TEXT DEFAULT 'active', -- active, inactive, expired, cancelled
  subscription_start_date TIMESTAMP WITH TIME ZONE,
  subscription_end_date TIMESTAMP WITH TIME ZONE,
  trial_end_date TIMESTAMP WITH TIME ZONE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  usage_stats JSONB DEFAULT '{}',
  preferences JSONB DEFAULT '{}',
  is_verified BOOLEAN DEFAULT false,
  last_login TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de dispositivos por usuario (multicuenta)
CREATE TABLE IF NOT EXISTS user_devices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  nickname TEXT DEFAULT NULL,
  description TEXT DEFAULT NULL,
  -- Configuración de firmas
  is_signature_enabled BOOLEAN DEFAULT false,
  signature_format TEXT DEFAULT 'suffix', -- 'suffix', 'prefix', 'custom'
  custom_signature_template TEXT DEFAULT NULL,
  signature_separator TEXT DEFAULT ' - ',
  -- Configuraciones generales
  preferences JSONB NOT NULL DEFAULT '{}',
  platform TEXT,
  user_agent TEXT,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (user_id, device_id)
);

-- Tabla de tags/etiquetas
CREATE TABLE IF NOT EXISTS tags (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#3b82f6',
  description TEXT,
  icon TEXT,
  category TEXT DEFAULT 'general',
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, name)
);

-- Tabla de plantillas
CREATE TABLE IF NOT EXISTS templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  content TEXT NOT NULL,
  variables JSONB DEFAULT '[]',
  category TEXT DEFAULT 'general',
  language TEXT DEFAULT 'es',
  is_active BOOLEAN DEFAULT true,
  is_public BOOLEAN DEFAULT false,
  usage_count INTEGER DEFAULT 0,
  last_used TIMESTAMP WITH TIME ZONE,
  tags TEXT[] DEFAULT '{}',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de contactos
CREATE TABLE IF NOT EXISTS contacts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  whatsapp_id TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  email TEXT,
  company TEXT,
  position TEXT,
  avatar_url TEXT,
  tags UUID[] DEFAULT '{}',
  notes TEXT,
  status TEXT DEFAULT 'active',
  priority TEXT DEFAULT 'normal',
  source TEXT DEFAULT 'whatsapp',
  last_contact TIMESTAMP WITH TIME ZONE,
  total_messages INTEGER DEFAULT 0,
  unread_count INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, whatsapp_id)
);

-- Tabla de conversaciones
CREATE TABLE IF NOT EXISTS conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
  title TEXT,
  status TEXT DEFAULT 'open',
  priority TEXT DEFAULT 'normal',
  assigned_to UUID REFERENCES user_profiles(id),
  tags UUID[] DEFAULT '{}',
  notes TEXT,
  last_message_at TIMESTAMP WITH TIME ZONE,
  message_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de log de mensajes salientes
CREATE TABLE IF NOT EXISTS messages_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  agent_nickname TEXT,
  wa_chat_id TEXT,
  wa_message_id TEXT,
  content TEXT,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'
);

-- =====================================================
-- 2. INSERTAR DATOS INICIALES
-- =====================================================

-- Insertar planes de suscripción
INSERT INTO subscription_plans (name, display_name, description, price_monthly, price_yearly, features, limits, sort_order) VALUES
('free', 'Plan Gratis', 'Plan básico para empezar', 0, 0, 
 '{
   "tags": true, 
   "templates": true, 
   "basic_analytics": true,
   "device_management": true,
   "signatures": true
 }', 
 '{
   "max_tags": 10, 
   "max_templates": 5, 
   "max_contacts": 100, 
   "max_messages_per_month": 1000,
   "max_devices": 4
 }', 1),
('premium', 'Plan Premium', 'Para equipos y profesionales', 19.99, 199.99, 
 '{
   "tags": true, 
   "templates": true, 
   "analytics": true, 
   "automations": true, 
   "integrations": true,
   "kanban": true,
   "device_management": true,
   "signatures": true,
   "team_collaboration": true
 }', 
 '{
   "max_tags": 100, 
   "max_templates": 50, 
   "max_contacts": 1000, 
   "max_messages_per_month": 10000, 
   "max_automations": 10,
   "max_devices": 4
 }', 2),
('business', 'Plan Business', 'Para empresas grandes', 49.99, 499.99, 
 '{
   "tags": true, 
   "templates": true, 
   "advanced_analytics": true, 
   "automations": true, 
   "integrations": true, 
   "kanban": true,
   "device_management": true,
   "signatures": true,
   "team_collaboration": true, 
   "api_access": true,
   "priority_support": true
 }', 
 '{
   "max_tags": 500, 
   "max_templates": 200, 
   "max_contacts": 10000, 
   "max_messages_per_month": 50000, 
   "max_automations": 50,
   "max_devices": 10
 }', 3)
ON CONFLICT (name) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  updated_at = NOW();

-- =====================================================
-- 3. FUNCIONES RPC
-- =====================================================

-- Función para registrar dispositivo (mejorada)
CREATE OR REPLACE FUNCTION register_device(
  p_device_id TEXT,
  p_user_id UUID,
  p_platform TEXT DEFAULT 'unknown',
  p_description TEXT DEFAULT NULL
) RETURNS user_devices
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  device_record user_devices;
BEGIN
  -- Verificar que el usuario existe y está autenticado
  IF p_user_id IS NULL OR p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Usuario no autorizado';
  END IF;

  INSERT INTO user_devices (device_id, user_id, platform, description, last_seen, created_at, updated_at)
  VALUES (p_device_id, p_user_id, p_platform, p_description, NOW(), NOW(), NOW())
  ON CONFLICT (user_id, device_id) 
  DO UPDATE SET 
    last_seen = NOW(),
    platform = EXCLUDED.platform,
    description = COALESCE(EXCLUDED.description, user_devices.description),
    updated_at = NOW()
  RETURNING * INTO device_record;
  
  RETURN device_record;
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error registrando dispositivo: %', SQLERRM;
END;
$$;

-- Función para actualizar configuración de dispositivo (mejorada)
CREATE OR REPLACE FUNCTION update_device_config(
  p_device_id TEXT,
  p_nickname TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_is_signature_enabled BOOLEAN DEFAULT NULL,
  p_signature_format TEXT DEFAULT NULL,
  p_custom_signature_template TEXT DEFAULT NULL,
  p_signature_separator TEXT DEFAULT NULL
) RETURNS user_devices
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  device_record user_devices;
BEGIN
  -- Verificar que el dispositivo pertenece al usuario autenticado
  IF NOT EXISTS (
    SELECT 1 FROM user_devices 
    WHERE device_id = p_device_id 
    AND user_id = auth.uid() 
    AND revoked = FALSE
  ) THEN
    RAISE EXCEPTION 'Dispositivo no encontrado o no autorizado';
  END IF;

  UPDATE user_devices 
  SET 
    nickname = COALESCE(p_nickname, nickname),
    description = COALESCE(p_description, description),
    is_signature_enabled = COALESCE(p_is_signature_enabled, is_signature_enabled),
    signature_format = COALESCE(p_signature_format, signature_format),
    custom_signature_template = COALESCE(p_custom_signature_template, custom_signature_template),
    signature_separator = COALESCE(p_signature_separator, signature_separator),
    last_seen = NOW(),
    updated_at = NOW()
  WHERE device_id = p_device_id AND user_id = auth.uid()
  RETURNING * INTO device_record;
  
  IF device_record IS NULL THEN
    RAISE EXCEPTION 'No se pudo actualizar el dispositivo';
  END IF;
  
  RETURN device_record;
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error actualizando configuración: %', SQLERRM;
END;
$$;

-- Función para obtener configuración de dispositivo (mejorada)
CREATE OR REPLACE FUNCTION get_device_config(p_device_id TEXT)
RETURNS user_devices
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  device_record user_devices;
BEGIN
  SELECT * INTO device_record
  FROM user_devices
  WHERE device_id = p_device_id 
  AND user_id = auth.uid() 
  AND revoked = FALSE;
  
  IF device_record IS NULL THEN
    RAISE EXCEPTION 'Dispositivo no encontrado';
  END IF;
  
  RETURN device_record;
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error obteniendo configuración: %', SQLERRM;
END;
$$;

-- Función para registrar mensajes con firma (mejorada)
CREATE OR REPLACE FUNCTION log_message_with_signature(
  p_device_id TEXT,
  p_wa_chat_id TEXT,
  p_original_content TEXT,
  p_final_content TEXT,
  p_wa_message_id TEXT DEFAULT NULL,
  p_signature_applied BOOLEAN DEFAULT FALSE
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_device user_devices;
  v_log_id UUID;
BEGIN
  -- Obtener información del dispositivo
  SELECT * INTO v_device
  FROM user_devices
  WHERE device_id = p_device_id 
  AND user_id = auth.uid() 
  AND revoked = FALSE;

  IF v_device.id IS NULL THEN
    RAISE EXCEPTION 'Dispositivo no encontrado o no autorizado';
  END IF;

  -- Insertar log del mensaje
  INSERT INTO messages_log (
    user_id, 
    device_id, 
    agent_nickname, 
    wa_chat_id, 
    wa_message_id, 
    content, 
    sent_at,
    metadata
  ) VALUES (
    v_device.user_id,
    p_device_id,
    v_device.nickname,
    p_wa_chat_id,
    p_wa_message_id,
    p_final_content,
    NOW(),
    jsonb_build_object(
      'original_content', p_original_content,
      'signature_applied', p_signature_applied
    )
  ) RETURNING id INTO v_log_id;

  RETURN v_log_id;
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error registrando mensaje: %', SQLERRM;
END;
$$;

-- Función para crear perfil de usuario automáticamente
CREATE OR REPLACE FUNCTION create_user_profile_on_signup()
RETURNS TRIGGER AS $$
DECLARE
  v_free_plan_id UUID;
BEGIN
  -- Obtener ID del plan gratuito
  SELECT id INTO v_free_plan_id 
  FROM subscription_plans 
  WHERE name = 'free' 
  LIMIT 1;

  -- Crear perfil de usuario
  INSERT INTO user_profiles (
    id, 
    email, 
    name,
    plan_id,
    subscription_status,
    subscription_start_date,
    created_at
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    v_free_plan_id,
    'active',
    NOW(),
    NOW()
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- 4. TRIGGERS
-- =====================================================

-- Trigger para crear perfil automáticamente al registrarse
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION create_user_profile_on_signup();

-- =====================================================
-- 5. POLÍTICAS RLS (HABILITADAS)
-- =====================================================

-- Los planes de suscripción son públicos (solo lectura)
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subscription_plans_select" ON subscription_plans;
CREATE POLICY "subscription_plans_select" ON subscription_plans FOR SELECT USING (true);

-- Habilitar RLS y crear políticas básicas
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages_log ENABLE ROW LEVEL SECURITY;

-- Políticas para user_profiles
DROP POLICY IF EXISTS "user_profiles_select" ON user_profiles;
DROP POLICY IF EXISTS "user_profiles_insert" ON user_profiles;
DROP POLICY IF EXISTS "user_profiles_update" ON user_profiles;
CREATE POLICY "user_profiles_select" ON user_profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "user_profiles_insert" ON user_profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "user_profiles_update" ON user_profiles FOR UPDATE USING (auth.uid() = id);

-- Políticas para user_devices
DROP POLICY IF EXISTS "user_devices_select" ON user_devices;
DROP POLICY IF EXISTS "user_devices_insert" ON user_devices;
DROP POLICY IF EXISTS "user_devices_update" ON user_devices;
DROP POLICY IF EXISTS "user_devices_delete" ON user_devices;
CREATE POLICY "user_devices_select" ON user_devices FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "user_devices_insert" ON user_devices FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_devices_update" ON user_devices FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "user_devices_delete" ON user_devices FOR DELETE USING (auth.uid() = user_id);

-- Políticas básicas para otras tablas (permitir todo para el usuario autenticado)
DROP POLICY IF EXISTS "tags_all" ON tags;
DROP POLICY IF EXISTS "templates_all" ON templates;
DROP POLICY IF EXISTS "contacts_all" ON contacts;
DROP POLICY IF EXISTS "conversations_all" ON conversations;
DROP POLICY IF EXISTS "messages_log_all" ON messages_log;
CREATE POLICY "tags_all" ON tags FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "templates_all" ON templates FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "contacts_all" ON contacts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "conversations_all" ON conversations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "messages_log_all" ON messages_log FOR ALL USING (auth.uid() = user_id);

-- =====================================================
-- 6. ÍNDICES PARA RENDIMIENTO
-- =====================================================

-- Índices básicos
CREATE INDEX IF NOT EXISTS idx_user_profiles_plan_id ON user_profiles(plan_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON user_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_device_id ON user_devices(device_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_last_seen ON user_devices(last_seen);
CREATE INDEX IF NOT EXISTS idx_tags_user_id ON tags(user_id);
CREATE INDEX IF NOT EXISTS idx_templates_user_id ON templates(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_whatsapp_id ON contacts(whatsapp_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_log_user_id ON messages_log(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_log_sent_at ON messages_log(sent_at);

-- =====================================================
-- CONFIGURACIÓN COMPLETADA
-- =====================================================

-- Mostrar resumen de configuración
SELECT 
  'Configuración completada' as status,
  (SELECT COUNT(*) FROM subscription_plans) as plans_created,
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE '%user_%') as tables_created;
