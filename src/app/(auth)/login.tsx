import { supabase } from '@/lib/supabase';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type CanalRecuperacao = 'email' | 'sms' | 'whatsapp';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const [modalRecuperacao, setModalRecuperacao] = useState(false);
  const [canal, setCanal] = useState<CanalRecuperacao>('email');
  const [telefone, setTelefone] = useState('');
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !senha) {
      Alert.alert('Atenção', 'Preencha o e-mail e a senha.');
      return;
    }

    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });
    setCarregando(false);

    if (error) {
      Alert.alert('Erro ao entrar', 'E-mail ou senha incorretos.');
      return;
    }

    router.replace('/(app)');
  }

  function formatarTelefoneE164(numero: string) {
    const digitos = numero.replace(/\D/g, '');
    if (digitos.startsWith('55') && digitos.length >= 12) {
      return `+${digitos}`;
    }
    return `+55${digitos}`;
  }

  async function handleEnviarRecuperacao() {
    if (canal === 'email') {
      if (!email.trim()) {
        Alert.alert('Atenção', 'Informe o e-mail da sua conta.');
        return;
      }

      setEnviandoRecuperacao(true);
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      setEnviandoRecuperacao(false);

      if (error) {
        Alert.alert('Erro ao enviar e-mail', error.message);
        return;
      }

      setModalRecuperacao(false);
      Alert.alert(
        'E-mail enviado',
        'Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Verifique também o spam.'
      );
      return;
    }

    const digitos = telefone.replace(/\D/g, '');
    if (digitos.length < 10) {
      Alert.alert('Atenção', 'Informe o número com DDD (ex.: 21999999999).');
      return;
    }

    const phoneE164 = formatarTelefoneE164(telefone);

    setEnviandoRecuperacao(true);
    const { error } = await supabase.auth.signInWithOtp({
      phone: phoneE164,
      options: {
        channel: canal,
      },
    });
    setEnviandoRecuperacao(false);

    if (error) {
      Alert.alert(
        'Configuração pendente',
        `${error.message}\n\nPara enviar por ${canal === 'whatsapp' ? 'WhatsApp' : 'SMS'}, ative o provedor Phone/Twilio no painel do Supabase.`
      );
      return;
    }

    setModalRecuperacao(false);
    Alert.alert(
      'Código enviado',
      `Enviamos um código de recuperação para o seu ${canal === 'whatsapp' ? 'WhatsApp' : 'SMS'}.`
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.subtitle}>CONTROLE DA CASA</Text>
            <Text style={styles.title}>Casa em Dia 🏡</Text>
            <Text style={styles.description}>
              Entre com sua conta para acompanhar as finanças da família.
            </Text>
          </View>

          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={styles.input}
            placeholder="seu@email.com"
            placeholderTextColor="#829087"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Senha</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Digite sua senha"
              placeholderTextColor="#829087"
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              value={senha}
              onChangeText={setSenha}
            />
            <Pressable
              style={styles.toggleButton}
              onPress={() => setMostrarSenha((prev) => !prev)}>
              <Text style={styles.toggleText}>
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.forgotButton}
            onPress={() => setModalRecuperacao(true)}>
            <Text style={styles.forgotText}>Esqueci minha senha</Text>
          </Pressable>

          <Pressable
            style={[styles.button, carregando && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={carregando}>
            <Text style={styles.buttonText}>
              {carregando ? 'Entrando...' : 'Entrar'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.registerLink}
            onPress={() => router.push('/(auth)/cadastro')}>
            <Text style={styles.registerText}>
              Não tem conta? <Text style={styles.registerTextBold}>Criar conta</Text>
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={modalRecuperacao} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Recuperar acesso</Text>
            <Text style={styles.modalSubtitle}>
              Escolha por onde deseja receber a recuperação:
            </Text>

            <View style={styles.channelRow}>
              <Pressable
                style={[
                  styles.channelBtn,
                  canal === 'email' && styles.channelBtnActive,
                ]}
                onPress={() => setCanal('email')}>
                <Text
                  style={[
                    styles.channelText,
                    canal === 'email' && styles.channelTextActive,
                  ]}>
                  E-mail
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.channelBtn,
                  canal === 'sms' && styles.channelBtnActive,
                ]}
                onPress={() => setCanal('sms')}>
                <Text
                  style={[
                    styles.channelText,
                    canal === 'sms' && styles.channelTextActive,
                  ]}>
                  SMS
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.channelBtn,
                  canal === 'whatsapp' && styles.channelBtnActive,
                ]}
                onPress={() => setCanal('whatsapp')}>
                <Text
                  style={[
                    styles.channelText,
                    canal === 'whatsapp' && styles.channelTextActive,
                  ]}>
                  WhatsApp
                </Text>
              </Pressable>
            </View>

            {canal === 'email' ? (
              <>
                <Text style={styles.label}>Seu e-mail cadastrado</Text>
                <TextInput
                  style={styles.input}
                  placeholder="seu@email.com"
                  placeholderTextColor="#829087"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>
                  {canal === 'whatsapp' ? 'Seu WhatsApp (com DDD)' : 'Seu celular (com DDD)'}
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="21999999999"
                  placeholderTextColor="#829087"
                  keyboardType="phone-pad"
                  value={telefone}
                  onChangeText={setTelefone}
                />
              </>
            )}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setModalRecuperacao(false)}
                disabled={enviandoRecuperacao}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.saveBtn,
                  enviandoRecuperacao && styles.buttonDisabled,
                ]}
                onPress={handleEnviarRecuperacao}
                disabled={enviandoRecuperacao}>
                <Text style={styles.saveBtnText}>
                  {enviandoRecuperacao ? 'Enviando...' : 'Enviar'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  header: {
    marginBottom: 24,
  },
  subtitle: {
    color: '#718078',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#183D2B',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 6,
  },
  description: {
    color: '#637269',
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E6ECE7',
  },
  label: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F5F7F5',
    borderWidth: 1,
    borderColor: '#DCE5DE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#183D2B',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F7F5',
    borderWidth: 1,
    borderColor: '#DCE5DE',
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#183D2B',
  },
  toggleButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleText: {
    color: '#205C3B',
    fontSize: 13,
    fontWeight: '700',
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: 10,
    paddingVertical: 4,
  },
  forgotText: {
    color: '#205C3B',
    fontSize: 13,
    fontWeight: '700',
  },
  button: {
    backgroundColor: '#205C3B',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  registerLink: {
    alignItems: 'center',
    marginTop: 18,
  },
  registerText: {
    color: '#637269',
    fontSize: 14,
  },
  registerTextBold: {
    color: '#205C3B',
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 22,
  },
  modalTitle: {
    color: '#183D2B',
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#637269',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  channelRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  channelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#EEF2EF',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCE5DE',
  },
  channelBtnActive: {
    backgroundColor: '#205C3B',
    borderColor: '#205C3B',
  },
  channelText: {
    color: '#244B34',
    fontSize: 13,
    fontWeight: '700',
  },
  channelTextActive: {
    color: '#FFFFFF',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#EEF2EF',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#244B34',
    fontWeight: '700',
    fontSize: 15,
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#205C3B',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});