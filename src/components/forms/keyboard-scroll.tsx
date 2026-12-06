import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from "react";
import {
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from "react-native";

type InputHandle = ComponentRef<typeof TextInput>;
type ScrollHandle = ComponentRef<typeof ScrollView>;

const KeyboardFocusContext = createContext<
  ((input: InputHandle | null) => void) | null
>(null);

export function useKeyboardInset() {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (event) => {
      setInset(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener(hideEvent, () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}

export function KeyboardScrollView({
  children,
  contentContainerStyle,
  bottomOffset = 16,
  padForKeyboard = false,
  onScroll,
  ...props
}: ScrollViewProps & {
  bottomOffset?: number;
  /** Extra scroll room so the last field and the button under it clear the keyboard. */
  padForKeyboard?: boolean;
}) {
  const scrollRef = useRef<ScrollHandle>(null);
  const offsetY = useRef(0);
  const focused = useRef<InputHandle | null>(null);
  const inset = useKeyboardInset();

  const align = useCallback(() => {
    const input = focused.current;
    if (!input || inset === 0) return;
    input.measureInWindow((_x, top, _width, height) => {
      const limit = Dimensions.get("window").height - inset - bottomOffset;
      const overflow = top + height - limit;
      if (overflow > 0) {
        scrollRef.current?.scrollTo({
          y: offsetY.current + overflow + 12,
          animated: true,
        });
      }
    });
  }, [bottomOffset, inset]);

  useEffect(() => {
    if (inset === 0) return;
    const id = setTimeout(align, 80);
    return () => clearTimeout(id);
  }, [align, inset]);

  const note = useCallback(
    (input: InputHandle | null) => {
      focused.current = input;
      setTimeout(align, 80);
    },
    [align],
  );

  return (
    <KeyboardFocusContext.Provider value={note}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={(event) => {
          offsetY.current = event.nativeEvent.contentOffset.y;
          onScroll?.(event);
        }}
        scrollEventThrottle={16}
        {...props}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
        {padForKeyboard && inset > 0 ? <View style={{ height: inset }} /> : null}
      </ScrollView>
    </KeyboardFocusContext.Provider>
  );
}

export const KeyboardField = forwardRef<InputHandle, TextInputProps>(
  function KeyboardField(props, ref) {
    const note = useContext(KeyboardFocusContext);
    const inner = useRef<InputHandle>(null);
    const setRef = (node: InputHandle | null) => {
      inner.current = node;
      assignRef(ref, node);
    };
    return (
      <TextInput
        {...props}
        ref={setRef}
        onFocus={(event) => {
          note?.(inner.current);
          props.onFocus?.(event);
        }}
      />
    );
  },
);

function assignRef(ref: Ref<InputHandle> | undefined, node: InputHandle | null) {
  if (typeof ref === "function") ref(node);
  else if (ref) ref.current = node;
}
