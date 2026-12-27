//
//  KeyboardChatScrollViewDecoratorView.mm
//  react-native-keyboard-controller
//

#import "KeyboardChatScrollViewDecoratorView.h"

#ifdef RCT_NEW_ARCH_ENABLED
#import <react/renderer/components/RNKC/ComponentDescriptors.h>
#import <react/renderer/components/RNKC/EventEmitters.h>
#import <react/renderer/components/RNKC/Props.h>
#import <react/renderer/components/RNKC/RCTComponentViewHelpers.h>

#import <React/RCTFabricComponentsPlugins.h>

using namespace facebook::react;

@interface KeyboardChatScrollViewDecoratorView () <
    RCTKeyboardChatScrollViewDecoratorViewViewProtocol>
@end

@implementation KeyboardChatScrollViewDecoratorView

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<
      KeyboardChatScrollViewDecoratorViewComponentDescriptor>();
}

// Needed because of this: https://github.com/facebook/react-native/pull/37274
+ (void)load
{
  [super load];
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps =
        std::make_shared<const KeyboardChatScrollViewDecoratorViewProps>();
    _props = defaultProps;
  }
  return self;
}

@end

Class<RCTComponentViewProtocol> KeyboardChatScrollViewDecoratorViewCls(void)
{
  return KeyboardChatScrollViewDecoratorView.class;
}
#endif
