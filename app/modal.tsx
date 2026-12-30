
import IconButton from "@/components/IconButton";
import { deleteTemplate, getTemplates, Template } from "@/utils/templates";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ModalScreen() {
  const insets = useSafeAreaInsets();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | undefined>(undefined);
  const [showModal, setShowModal] = useState(true);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const templates = await getTemplates();
      setTemplates(templates);
    })();
  }, []);


  const handleSelect = useCallback((template: Template, fields: { [name: string]: string }) => {
    router.push({
      pathname: "/tasks/new",
      params: { templateId: template.id.toString(), ...fields },
    });
    setSelectedTemplate(undefined);
  }, [router]);

  const handleDelete = useCallback(
    async (template: Template) => {
      const confirmed = await new Promise<boolean>((resolve) => {
        Alert.alert(
          "Delete Template",
          "Are you sure you wish to delete this template?",
          [
            { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
            { text: "Delete", onPress: () => resolve(true) },
          ],
        );
      });
      if (!confirmed) return;
      const next = await deleteTemplate(template.id);
      setTemplates(next);
    },
    [],
  );

  return (
    <View
      className="h-full"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      {selectedTemplate && (
        <Modal
          visible={!!selectedTemplate}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedTemplate(undefined)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Fill Template</Text>
              {(() => {
                let reconstructed = selectedTemplate.label;

                for (const [name, index] of Object.entries(selectedTemplate.paramFields).sort((a, b) => b[1] - a[1])) {
                  reconstructed =
                    reconstructed.slice(0, index) +
                    `{{${name}}}` +
                    reconstructed.slice(index);
                }

                return (
                  <Text style={{ fontSize: 15, color: "#666", marginBottom: 20 }}>
                    {reconstructed}
                  </Text>
                );
              })()}
              {Object.keys(selectedTemplate.paramFields).map((name) => (
                <View key={name} style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>{name}</Text>
                  <TextInput
                    placeholder={`Enter ${name}`}
                    style={styles.input}
                    value={fieldValues[name] ?? ""}
                    onChangeText={(value) =>
                      setFieldValues((prev) => ({
                        ...prev,
                        [name]: value,
                      }))
                    }
                  />
                </View>
              ))}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    setSelectedTemplate(undefined);
                    setFieldValues({});
                  }}
                >
                  <Text style={styles.cancelButton}>Cancel</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    handleSelect(selectedTemplate, fieldValues)
                  }}
                >
                  <Text style={styles.submitButton}>Continue</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
      {templates.length ? Promise.all(templates.map(async (t) => {
        let reconstructed = t.label;
        
        const dublicates: Record<string, number> = {};
        const incrementFieldsArr = await Promise.all(Object.entries(t.incrementFields).map(async ([name, index])=>{
          let newName = dublicates[name];
          if(!newName){
            const r = await AsyncStorage.getItem(name);
            newName = r ? Number(r) + 1 : 1;
            dublicates[name] = newName;
          }
          return [`[[${newName}]]`, index];
        })) as [string, number][];

        const paramFieldsArr = Object.entries(t.paramFields).map(([name, index])=>{
          return [`{{${name}}}`, index];
        }) as [string, number][];
        
        const arr = [...paramFieldsArr, ...incrementFieldsArr];
        
        for (const [name, index] of arr.sort((a, b) => b[1] - a[1])) {
          reconstructed =
            reconstructed.slice(0, index) +
            name +
            reconstructed.slice(index);
        }

        return <View key={t.id} style={styles.rowContainer}>
          <IconButton
            name={{
              ios: "trash",
              android: "delete",
              web: "delete",
            }}
            size={20}
            tintColor="#6750a4"
            onPress={() => handleDelete(t)}
          />
          <Pressable
            onPress={() => { setSelectedTemplate(t); }}
            style={styles.row}
          >
            <Text style={styles.label}>{reconstructed}</Text>
          </Pressable>
        </View>
      })) : (<Text style={{ margin: "auto" }}>Nobody here but us chickens!</Text>)}
    </View>
  );
}

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  row: {
    flex: 1,
    paddingLeft: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 24,
    marginTop: 12,
  },
  cancelButton: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  submitButton: {
    color: "#6750a4",
    fontSize: 16,
    fontWeight: "700",
  },
});
