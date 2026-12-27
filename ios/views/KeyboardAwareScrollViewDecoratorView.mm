//
//  KeyboardAwareScrollViewDecoratorView.mm
//  react-native-keyboard-controller
//

#import "KeyboardAwareScrollViewDecoratorView.h"

#ifdef RCT_NEW_ARCH_ENABLED
#import <react/renderer/components/RNKC/ComponentDescriptors.h>
#import <react/renderer/components/RNKC/EventEmitters.h>
#import <react/renderer/components/RNKC/Props.h>
#import <react/renderer/components/RNKC/RCTComponentViewHelpers.h>

#import <React/RCTFabricComponentsPlugins.h>

using namespace facebook::react;

@interface KeyboardAwareScrollViewDecoratorView () <
    RCTKeyboardAwareScrollViewDecoratorViewViewProtocol>
@end

@implementation KeyboardAwareScrollViewDecoratorView

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<
      KeyboardAwareScrollViewDecoratorViewComponentDescriptor>();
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
        std::make_shared<const KeyboardAwareScrollViewDecoratorViewProps>();
    _props = defaultProps;
  }
  return self;
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTKeyboardAwareScrollViewDecoratorViewHandleCommand(self, commandName, args);
}

- (void)assureFocusedInputVisible
{
  // TODO: implement together with the scrolling to the focused input
}

@end

Class<RCTComponentViewProtocol> KeyboardAwareScrollViewDecoratorViewCls(void)
{
  return KeyboardAwareScrollViewDecoratorView.class;
}
#endif
