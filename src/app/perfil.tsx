import { supabase } from '@/lib/supabase';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PerfilScreen() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    async function carregarPerfil() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      setNome(user.user_metadata?.nome ?? '');
      setEmail(user.email ?? '');
      setWhatsapp(user.user_metadata?.whatsapp ?? '');

      const avatarSalvo = user.user_metadata?.avatar_url ?? null;
      const fotoValida =
        Platform.OS === 'web' && avatarSalvo?.startsWith('file://')
          ? null
          : avatarSalvo;
      setFotoUri(fotoValida);
    }

    carregarPerfil();
  }, []);

  function mostrarAviso(titulo: string, mensagem: string) {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}: ${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  }

  async function escolherFoto() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      mostrarAviso('Permissão necessária', 'Autorize o acesso à galeria para trocar a foto.');
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!resultado.canceled && resultado.assets[0]?.uri) {
      setFotoUri(resultado.assets[0].uri);
    }
  }

  async function subirAvatarParaSupabase(uriLocal: string, userId: string): Promise<string> {
    if (uriLocal.startsWith('http://') || uriLocal.startsWith('https://')) {
      return uriLocal;
    }

    const resposta = await fetch(uriLocal);
    const arrayBuffer = await resposta.arrayBuffer();
    const caminhoArquivo = `${userId}/avatar.jpg`;

    const { error: erroUpload } = await supabase.storage
      .from('avatars')
      .upload(caminhoArquivo, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (erroUpload) {
      throw erroUpload;
    }

    const { data } = supabase.storage
      .from('avatars')
      .getPublicUrl(caminhoArquivo);

    return `${data.publicUrl}?t=${Date.now()}`;
  }

  async function handleSalvarPerfil() {
    const digitosZap = whatsapp.replace(/\D/g, '');
    if (whatsapp.trim() && digitosZap.length < 10) {
      mostrarAviso('Atenção', 'Informe o WhatsApp com DDD (ex.: 21999999999).');
      return;
    }

    setSalvando(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        mostrarAviso('Erro', 'Sessão expirada. Entre novamente.');
        return;
      }

      let urlAvatarFinal = fotoUri;
      if (fotoUri && !fotoUri.startsWith('http')) {
        urlAvatarFinal = await subirAvatarParaSupabase(fotoUri, user.id);
        setFotoUri(urlAvatarFinal);
      }

      const { error } = await supabase.auth.updateUser({
        data: {
          nome: nome.trim(),
          whatsapp: digitosZap || null,
          avatar_url: urlAvatarFinal,
        },
      });

      if (error) {
        mostrarAviso('Erro ao salvar', error.message);
        return;
      }

      mostrarAviso('Sucesso', 'Perfil atualizado!');
    } catch (err: unknown) {
      const mensagem =
        err instanceof Error ? err.message : 'Não foi possível enviar a imagem.';
      mostrarAviso('Erro ao enviar foto', mensagem);
    } finally {
      setSalvando(false);
    }
  }

  async function handleSair() {
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  }

  function handleVoltar() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)');
    }
  }

  const iniciais = nome.trim()
    ? nome
        .trim()
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'CD';

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <Pressable onPress={handleVoltar}>
              <Text style={styles.backText}>← Voltar</Text>
            </Pressable>
            <Text style={styles.headerTitle}>Meu Perfil</Text>
            <View style={{ width: 55 }} />
          </View>

          <View style={styles.avatarSection}>
            <Pressable style={styles.avatar} onPress={escolherFoto}>
              {fotoUri ? (
                <Image
                  source={{ uri: fotoUri }}
                  style={styles.avatarImage}
                  onError={() => setFotoUri(null)}
                />
              ) : (
                <Text style={styles.avatarText}>{iniciais}</Text>
              )}
            </Pressable>
            <Pressable onPress={escolherFoto}>
              <Text style={styles.changePhotoText}>Alterar foto</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Nome</Text>
            <TextInput
              style={styles.input}
              placeholder="Seu nome"
              placeholderTextColor="#829087"
              value={nome}
              onChangeText={setNome}
            />

            <Text style={styles.label}>E-mail</Text>
            <TextInput
              style={[styles.input, styles.inputDisabled]}
              value={email}
              editable={false}
            />

            <Text style={styles.label}>WhatsApp com DDD (recuperação)</Text>
            <TextInput
              style={styles.input}
              placeholder="21999999999"
              placeholderTextColor="#829087"
              keyboardType="phone-pad"
              value={whatsapp}
              onChangeText={setWhatsapp}
            />

            <Pressable
              style={[styles.saveBtn, salvando && styles.buttonDisabled]}
              onPress={handleSalvarPerfil}
              disabled={salvando}>
              <Text style={styles.saveBtnText}>
                {salvando ? 'Salvando...' : 'Salvar alterações'}
              </Text>
            </Pressable>
          </View>

          <Pressable style={styles.logoutBtn} onPress={handleSair}>
            <Text style={styles.logoutText}>Sair da conta</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F5',
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backText: {
    color: '#205C3B',
    fontSize: 15,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#183D2B',
    fontSize: 18,
    fontWeight: '800',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#DCEBE0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#205C3B',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: '#23613D',
    fontSize: 30,
    fontWeight: '800',
  },
  changePhotoText: {
    color: '#205C3B',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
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
  inputDisabled: {
    opacity: 0.65,
  },
  saveBtn: {
    backgroundColor: '#205C3B',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  logoutBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#FCE8E6',
    alignItems: 'center',
  },
  logoutText: {
    color: '#B42318',
    fontSize: 15,
    fontWeight: '700',
  },
});