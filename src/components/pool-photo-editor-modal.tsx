import { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";

import { getPoolPhotoPermissionError, optimizePoolPhoto } from "../services/pool-photo-service";
import colors from "../theme/colors";
import { PoolReferencePhoto } from "./pool-reference-photo";
import { PrimaryButton } from "./primary-button";

type PoolPhotoEditorModalProps = {
  currentPhotoUri?: string;
  onCancel: () => void;
  onSave: (photoUri: string | null) => Promise<void>;
  poolName: string;
  visible: boolean;
};

export function PoolPhotoEditorModal({
  currentPhotoUri,
  onCancel,
  onSave,
  poolName,
  visible,
}: PoolPhotoEditorModalProps) {
  const [draftPhotoUri, setDraftPhotoUri] = useState(currentPhotoUri ?? "");
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveInProgressRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setDraftPhotoUri(currentPhotoUri ?? "");
    setErrorMessage("");
    setConfirmingRemoval(false);
    setProcessingPhoto(false);
    setSaving(false);
    saveInProgressRef.current = false;
  }, [currentPhotoUri, visible]);

  async function selectPhoto(source: "camera" | "gallery") {
    try {
      setErrorMessage("");
      setProcessingPhoto(true);
      const permission =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setErrorMessage(getPoolPhotoPermissionError(source));
        return;
      }

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              allowsEditing: true,
              mediaTypes: ["images"],
              quality: 0.82,
            })
          : await ImagePicker.launchImageLibraryAsync({
              allowsEditing: true,
              mediaTypes: ["images"],
              quality: 0.82,
            });

      if (result.canceled || !result.assets[0]?.uri) {
        return;
      }

      setDraftPhotoUri(
        await optimizePoolPhoto(result.assets[0].uri, result.assets[0].file),
      );
      setConfirmingRemoval(false);
    } catch (error) {
      setErrorMessage(
        source === "camera"
          ? "Não foi possível abrir a câmera. No Web, tente escolher uma foto da galeria."
          : error instanceof Error
            ? error.message
            : "Não foi possível selecionar a foto.",
      );
    } finally {
      setProcessingPhoto(false);
    }
  }

  async function handleSave() {
    if (saveInProgressRef.current) {
      return;
    }

    try {
      saveInProgressRef.current = true;
      setErrorMessage("");
      setSaving(true);
      await onSave(draftPhotoUri || null);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Não foi possível salvar a foto de referência.",
      );
    } finally {
      saveInProgressRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (!saving) {
          onCancel();
        }
      }}
      transparent
      visible={visible}
    >
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
            <View style={styles.heading}>
              <Text style={styles.title}>Foto de referência</Text>
              <Text selectable style={styles.subtitle}>
                {poolName}
              </Text>
            </View>

            <PoolReferencePhoto size="hero" uri={draftPhotoUri} />

            {errorMessage ? (
              <Text selectable style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}

            <View style={styles.actions}>
              <PrimaryButton
                disabled={saving || processingPhoto}
                onPress={() => void selectPhoto("camera")}
                style={styles.actionButton}
                title="Tirar foto"
                variant="secondary"
              />
              <PrimaryButton
                disabled={saving || processingPhoto}
                onPress={() => void selectPhoto("gallery")}
                style={styles.actionButton}
                title="Escolher da galeria"
                variant="secondary"
              />
              {draftPhotoUri ? (
                <PrimaryButton
                  disabled={saving || processingPhoto}
                  onPress={() => setConfirmingRemoval(true)}
                  style={styles.actionButton}
                  title="Remover foto"
                  variant="danger"
                />
              ) : null}
            </View>

            {confirmingRemoval ? (
              <View style={styles.removalConfirmation}>
                <Text selectable style={styles.confirmationText}>
                  Tem certeza que deseja remover a foto de referência desta piscina?
                </Text>
                <View style={styles.actions}>
                  <PrimaryButton
                    disabled={saving || processingPhoto}
                    onPress={() => {
                      setDraftPhotoUri("");
                      setConfirmingRemoval(false);
                    }}
                    style={styles.actionButton}
                    title="Confirmar remoção"
                    variant="danger"
                  />
                  <PrimaryButton
                    disabled={saving || processingPhoto}
                    onPress={() => setConfirmingRemoval(false)}
                    style={styles.actionButton}
                    title="Manter foto"
                    variant="secondary"
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.footer}>
              <PrimaryButton
                disabled={saving || processingPhoto}
                onPress={onCancel}
                style={styles.footerButton}
                title="Cancelar"
                variant="secondary"
              />
              <PrimaryButton
                loading={saving || processingPhoto}
                onPress={() => void handleSave()}
                style={styles.footerButton}
                title={
                  processingPhoto
                    ? "Preparando foto..."
                    : saving
                      ? "Enviando foto..."
                      : "Salvar"
                }
                variant="success"
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    flexGrow: 1,
    minWidth: 180,
    width: "auto",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  backdrop: {
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  content: {
    gap: 18,
    padding: 20,
  },
  error: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderColor: "rgba(239, 68, 68, 0.5)",
    borderRadius: 8,
    borderWidth: 1,
    color: colors.white,
    fontWeight: "700",
    padding: 12,
  },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "flex-end",
  },
  footerButton: {
    maxWidth: 180,
    minWidth: 130,
  },
  heading: {
    gap: 4,
  },
  modal: {
    backgroundColor: colors.card,
    borderColor: colors.borderStrong,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    maxHeight: "94%",
    maxWidth: 680,
    overflow: "hidden",
    width: "100%",
  },
  confirmationText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
  },
  removalConfirmation: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderColor: "rgba(239, 68, 68, 0.42)",
    borderRadius: 10,
    borderWidth: 1,
    gap: 12,
    padding: 12,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  title: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "900",
  },
});
