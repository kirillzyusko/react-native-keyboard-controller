import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  type ImageInstance,
  PanResponder,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useAnimatedValue,
} from "react-native";
import { OverKeyboardView } from "react-native-keyboard-controller";

const images = [
  [
    "https://images.unsplash.com/photo-1558980664-2cd663cf8dde?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1481575184241-4754ea78a1bf?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=3000&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  ],
  [
    "https://images.unsplash.com/photo-1558980664-2506fca6bfc2?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1558981852-426c6c22a060?q=80&w=3542&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1485908518669-ad17eac8cb57?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  ],
  [
    "https://images.unsplash.com/photo-1535049979531-a3c737b8caba?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1515777315835-281b94c9589f?q=80&w=3312&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    "https://images.unsplash.com/photo-1558980664-28d10ee9bb52?q=80&w=3540&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  ],
];
const IMAGES_PER_ROW = 3;
const ANIMATION_DURATION = 350;
const animate = (value: Animated.Value, toValue: number) =>
  Animated.timing(value, {
    toValue,
    duration: ANIMATION_DURATION,
    easing: Easing.inOut(Easing.ease),
    useNativeDriver: true,
  });

const { width, height } = Dimensions.get("window");

type SharedTransitionProps = {
  visible: boolean;
  image: { img: string; coordinates: Coordinates };
  onClose: () => void;
};

const SharedTransition = ({
  visible,
  image,
  onClose,
}: SharedTransitionProps) => {
  const progress = useAnimatedValue(0);
  const opacity = useAnimatedValue(0);
  const offset = useAnimatedValue(0);

  useEffect(() => {
    const toValue = visible ? 1 : 0;

    Animated.parallel([
      animate(progress, toValue),
      animate(opacity, toValue),
    ]).start();
  }, [visible]);

  const hide = useCallback(() => {
    Animated.parallel([animate(progress, 0), animate(opacity, 0)]).start(
      onClose,
    );
  }, [onClose]);

  const [gesture] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, { dy }) => {
        offset.setValue(dy / IMAGES_PER_ROW);
        opacity.setValue(1 - Math.abs(dy / (height / 2)));
      },
      onPanResponderRelease: () => {
        Animated.parallel([animate(offset, 0), animate(opacity, 1)]).start();
      },
    }),
  );

  const { coordinates } = image;
  const interpolate = (from: number, to: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const style = {
    position: "absolute",
    width: coordinates.width,
    height: coordinates.height,
    marginTop: coordinates.pageY,
    marginLeft: coordinates.pageX,
    transform: [
      {
        translateX: interpolate(
          0,
          width / 2 - coordinates.width / 2 - coordinates.pageX,
        ),
      },
      {
        translateY: interpolate(
          0,
          height / 2 - coordinates.height / 2 - coordinates.pageY,
        ),
      },
      { scale: interpolate(1, IMAGES_PER_ROW) },
      { translateY: offset },
    ],
  } as const;

  return (
    <OverKeyboardView visible={visible}>
      <View style={styles.container}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.container}
          onPress={hide}
        >
          <Animated.View style={[styles.background, { opacity }]} />
        </TouchableOpacity>

        {!!image.img && (
          <Animated.Image
            {...gesture.panHandlers}
            fadeDuration={0}
            source={{ uri: image.img }}
            style={style}
          />
        )}
      </View>
    </OverKeyboardView>
  );
};

type ImagePreviewProps = {
  src: string;
  modal: string;
  isModalVisible: boolean;
  onShowImage: (img: string, coordinates: Coordinates) => void;
};

const ImagePreview = ({
  src,
  modal,
  isModalVisible,
  onShowImage,
}: ImagePreviewProps) => {
  const ref = useRef<ImageInstance>(null);
  const [isModalFullyVisible, setModalFullyVisible] = useState(isModalVisible);

  useEffect(() => {
    if (isModalVisible) {
      setTimeout(() => setModalFullyVisible(true), ANIMATION_DURATION);
    } else {
      setModalFullyVisible(false);
    }
  }, [isModalVisible]);

  const onPressHandler = useCallback(() => {
    ref.current?.measure((x, y, w, h, pageX, pageY) => {
      onShowImage(src, { x, y, width: w, height: h, pageX, pageY });
    });
  }, [onShowImage, src]);

  return (
    <TouchableOpacity onPress={onPressHandler}>
      {modal === src && isModalFullyVisible ? (
        <View style={styles.image} />
      ) : (
        <Image
          ref={ref}
          fadeDuration={0}
          source={{ uri: src }}
          style={styles.image}
        />
      )}
    </TouchableOpacity>
  );
};

type Coordinates = {
  x: number;
  y: number;
  width: number;
  height: number;
  pageX: number;
  pageY: number;
};

function ImageGallery() {
  const [show, setShow] = useState(false);
  const [image, setImage] = useState({
    img: "",
    coordinates: {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      pageX: 0,
      pageY: 0,
    },
  });
  const onShowImage = useCallback((img: string, coordinates: Coordinates) => {
    setImage({ img, coordinates });
    setShow(true);
  }, []);
  const onClose = useCallback(() => setShow(false), []);

  return (
    <>
      <View style={styles.container}>
        <TextInput
          placeholder="Search"
          placeholderTextColor="#4c4c4c"
          style={styles.search}
        />
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="always"
          style={styles.container}
        >
          {images.map((item, i) => (
            <View key={i} style={styles.row}>
              {item.map((img) => (
                <ImagePreview
                  key={img}
                  isModalVisible={show}
                  modal={image.img}
                  src={img}
                  onShowImage={onShowImage}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
      <SharedTransition image={image} visible={show} onClose={onClose} />
    </>
  );
}

const IMAGE_SIZE = width / IMAGES_PER_ROW;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
    backgroundColor: "black",
  },
  search: {
    height: 50,
    backgroundColor: "white",
    borderRadius: 50,
    marginHorizontal: 10,
    paddingHorizontal: 10,
    marginVertical: 10,
  },
  image: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    backgroundColor: "#dcdcdc",
  },
  row: {
    flexDirection: "row",
    gap: 5,
    marginBottom: 5,
  },
});

export default ImageGallery;
