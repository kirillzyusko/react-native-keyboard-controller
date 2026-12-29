import { render, renderHook } from "@testing-library/react-native";
import React from "react";
import * as ReactNative from "react-native";

import type * as LibraryModule from "../../index";
import type * as ReanimatedWrapperModule from "../index";

type MockReanimatedFactory = () => unknown;

/**
 * Loads the library modules in a fresh Jest module registry with a custom
 * `react-native-reanimated` mock factory (for example throwing MODULE_NOT_FOUND
 * or returning an empty fallback object).
 *
 * @param reanimatedFactory - Factory registered via `jest.doMock("react-native-reanimated", ...)`.
 * @returns Loaded library entrypoint and reanimated wrapper modules.
 */
function loadWithReanimated(reanimatedFactory: MockReanimatedFactory) {
  jest.resetModules();

  jest.doMock("react", () => React);
  jest.doMock("react-native", () => ReactNative);
  // `AnimatedProps` calls `findNodeHandle` through `RendererProxy`, which loads
  // `react-native-renderer` (19.1.0) and throws against root `react` (19.3.0).
  jest.doMock("react-native/Libraries/ReactNative/RendererProxy", () => ({
    findNodeHandle: jest.fn(() => 1),
  }));
  jest.doMock("../../bindings", () => jest.requireActual("../../bindings.ts"));
  jest.doMock("react-native-reanimated", reanimatedFactory);

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const reanimated = require("../index") as typeof ReanimatedWrapperModule;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const library = require("../../index") as typeof LibraryModule;

  return { reanimated, library };
}

const throwMissingReanimated = () => {
  const error = new Error(
    "Cannot find module 'react-native-reanimated'",
  ) as Error & { code?: string };

  error.code = "MODULE_NOT_FOUND";

  throw error;
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe("optional react-native-reanimated support", () => {
  describe("when react-native-reanimated is not installed", () => {
    it("exposes working stub primitives and marks Reanimated as unavailable", () => {
      const { reanimated } = loadWithReanimated(throwMissingReanimated);

      expect(reanimated.isReanimatedAvailable).toBe(false);
      expect(reanimated.default.View).toBe(ReactNative.View);
      expect(reanimated.default.ScrollView).toBe(ReactNative.ScrollView);

      const Dummy = () => null;

      expect(reanimated.default.createAnimatedComponent(Dummy)).toBe(Dummy);

      const mutable = reanimated.makeMutable(10);

      expect(mutable.value).toBe(10);
      expect(mutable.get()).toBe(10);
      mutable.set(20);
      expect(mutable.value).toBe(20);
      mutable.set((prev) => prev + 5);
      expect(mutable.get()).toBe(25);
      mutable.modify((prev) => prev * 2);
      expect(mutable.value).toBe(50);

      const { result: svResult, rerender: rerenderSV } = renderHook(() =>
        reanimated.useSharedValue(1),
      );
      const initialSV = svResult.current;

      initialSV.value = 42;
      rerenderSV({});
      expect(svResult.current).toBe(initialSV);
      expect(svResult.current.value).toBe(42);

      const { result: derivedResult } = renderHook(() =>
        reanimated.useDerivedValue(() => initialSV.value + 1),
      );

      expect(derivedResult.current.value).toBe(43);

      const { result: refResult } = renderHook(() =>
        reanimated.useAnimatedRef<React.Component>(),
      );
      const fakeNode = {} as React.Component;

      expect(refResult.current.current).toBeNull();
      expect(refResult.current()).toBe(0);
      refResult.current(fakeNode);
      expect(refResult.current.current).toBe(fakeNode);
      expect(refResult.current.getTag?.()).toBeNull();

      const { result: styleResult } = renderHook(() =>
        reanimated.useAnimatedStyle(() => ({ opacity: 1 })),
      );
      const { result: propsResult } = renderHook(() =>
        reanimated.useAnimatedProps(() => ({})),
      );

      expect(styleResult.current).toEqual({});
      expect(propsResult.current).toEqual({});

      const { result: handlerResult } = renderHook(() =>
        reanimated.useHandler({}, []),
      );

      expect(handlerResult.current).toEqual({
        context: {},
        doDependenciesDiffer: false,
        useWeb: false,
      });

      const uiCallback = jest.fn();

      reanimated.runOnUI(uiCallback)();
      expect(uiCallback).not.toHaveBeenCalled();

      const jsCallback = jest.fn((value: number) => value * 2);

      expect(reanimated.runOnJS(jsCallback)(4)).toBe(8);
      expect(reanimated.interpolate(0.5, [0, 1], [10, 20])).toBe(15);
      expect(reanimated.interpolate(0.5, [0, 0], [10, 20])).toBe(10);
      expect(reanimated.clamp(15, 0, 10)).toBe(10);
      expect(reanimated.withTiming(100)).toBe(100);
      expect(reanimated.withDelay(25, 100)).toBe(100);
      expect(typeof reanimated.Easing.bezier(0.2, 0, 0.3, 0.9)).toBe(
        "function",
      );
      expect(reanimated.Easing.inOut(reanimated.Easing.cubic)(0.5)).toBe(0.5);
    });

    it("allows KeyboardProvider and non-Reanimated hooks to work with zero warnings", () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { library } = loadWithReanimated(throwMissingReanimated);
      const {
        KeyboardProvider,
        useKeyboardAnimation,
        useKeyboardController,
        useKeyboardState,
      } = library;

      const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
        <KeyboardProvider>{children}</KeyboardProvider>
      );

      const { result } = renderHook(
        () => ({
          animation: useKeyboardAnimation(),
          controller: useKeyboardController(),
          state: useKeyboardState(),
        }),
        { wrapper },
      );

      expect(result.current.animation.progress).toBeInstanceOf(
        ReactNative.Animated.Value,
      );
      expect(result.current.animation.height).toBeDefined();
      expect(result.current.controller.enabled).toBe(true);
      expect(result.current.state.isVisible).toBe(false);
      expect(warn).not.toHaveBeenCalled();
    });

    it("warns once in dev and does not crash when Reanimated hooks are called", () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { library } = loadWithReanimated(throwMissingReanimated);
      const {
        KeyboardProvider,
        useAnimatedKeyboard,
        useFocusedInputHandler,
        useKeyboardHandler,
        useReanimatedFocusedInput,
        useReanimatedKeyboardAnimation,
      } = library;

      const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
        <KeyboardProvider>{children}</KeyboardProvider>
      );

      const { result } = renderHook(
        () => {
          const anim = useReanimatedKeyboardAnimation();
          const focused = useReanimatedFocusedInput();
          const compat = useAnimatedKeyboard();

          useKeyboardHandler({ onSync: jest.fn(), onMove: jest.fn() }, []);
          useFocusedInputHandler({ onSelectionChange: jest.fn() }, []);

          return { anim, focused, compat };
        },
        { wrapper },
      );

      expect(result.current.anim.height.value).toBe(0);
      expect(result.current.anim.progress.value).toBe(0);
      expect(result.current.focused.input.value).toBeNull();
      expect(result.current.compat.height.value).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("react-native-reanimated"),
      );
    });

    it("exports stub handlers on web entry when Reanimated is not installed", () => {
      jest.resetModules();

      jest.doMock("react", () => React);
      jest.doMock("react-native", () => ReactNative);
      jest.doMock("react-native-reanimated", throwMissingReanimated);

      const webReanimated: typeof ReanimatedWrapperModule =
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        require("../index.ts");

      expect(webReanimated.isReanimatedAvailable).toBe(false);
      expect(typeof webReanimated.useAnimatedKeyboardHandler({}, [])).toBe(
        "function",
      );
      expect(typeof webReanimated.useFocusedInputLayoutHandler({}, [])).toBe(
        "function",
      );
      expect(typeof webReanimated.useFocusedInputSelectionHandler({}, [])).toBe(
        "function",
      );
    });

    it("renders Reanimated-backed components without crashing", () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { library } = loadWithReanimated(throwMissingReanimated);
      const {
        KeyboardAvoidingView,
        KeyboardAwareScrollView,
        KeyboardChatScrollView,
        KeyboardEffects,
        KeyboardProvider,
        KeyboardStickyView,
        KeyboardToolbar,
      } = library;

      expect(() =>
        render(
          <KeyboardProvider>
            <KeyboardStickyView>
              <ReactNative.View />
            </KeyboardStickyView>
            <KeyboardAvoidingView behavior="padding">
              <ReactNative.View />
            </KeyboardAvoidingView>
            <KeyboardAwareScrollView>
              <ReactNative.View />
            </KeyboardAwareScrollView>
            <KeyboardChatScrollView>
              <ReactNative.View />
            </KeyboardChatScrollView>
            <KeyboardToolbar />
            <KeyboardEffects>
              <ReactNative.View />
            </KeyboardEffects>
          </KeyboardProvider>,
        ),
      ).not.toThrow();

      expect(warn).toHaveBeenCalledTimes(1);
    });
  });

  describe("when bundler resolves react-native-reanimated to an empty object", () => {
    it("falls back to stubs cleanly", () => {
      const { reanimated } = loadWithReanimated(() => ({}));

      expect(reanimated.isReanimatedAvailable).toBe(false);
      expect(reanimated.default.View).toBe(ReactNative.View);
      expect(reanimated.default.ScrollView).toBe(ReactNative.ScrollView);
      expect(reanimated.makeMutable(7).value).toBe(7);
    });
  });

  describe("when react-native-reanimated is installed", () => {
    it("delegates to the installed package and does not warn", () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const { reanimated } = loadWithReanimated(() =>
        jest.requireActual("react-native-reanimated/mock"),
      );

      expect(reanimated.isReanimatedAvailable).toBe(true);
      reanimated.warnReanimatedNotInstalled();
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
