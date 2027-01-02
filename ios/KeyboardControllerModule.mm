//
//  KeyboardControllerModule.m
//  KeyboardController
//
//  Created by Kiryl Ziusko on 22.04.22.
//  Copyright © 2022 Facebook. All rights reserved.
//

#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

// Thanks to this guard, we won't import this header when we build for the old architecture.
#ifdef RCT_NEW_ARCH_ENABLED
#import <RNKC/RNKC.h>
#endif

#import "KeyboardControllerModule-Header.h"

#import "KeyboardControllerSwiftInterop.h"

#import <React/RCTEventDispatcherProtocol.h>
#ifndef RCT_NEW_ARCH_ENABLED
#import <React/RCTUIManager.h>
#endif

// The app window can resize independently of the screen and of the React view tree.
// Read its bounds during layout, when UIKit has applied the new size.
@interface RNKCWindowSizeObserver : UIView
- (instancetype)initWithController:(KeyboardController *)controller;
- (void)invalidate;
@end

@implementation RNKCWindowSizeObserver {
  __weak KeyboardController *_controller;
  CGSize _lastSize;
}

- (instancetype)initWithController:(KeyboardController *)controller
{
  if (self = [super initWithFrame:CGRectZero]) {
    _controller = controller;
    self.userInteractionEnabled = NO;
    self.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;

    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self
               selector:@selector(attachToWindow:)
                   name:UIWindowDidBecomeKeyNotification
                 object:nil];
    [center addObserver:self
               selector:@selector(attachToWindow:)
                   name:UIApplicationDidBecomeActiveNotification
                 object:nil];
    [self attachToWindow:nil];
  }
  return self;
}

- (void)attachToWindow:(NSNotification *)notification
{
  UIWindow *window = UIApplication.sharedApplication.activeWindow;
  if (!window || window == self.window) {
    return;
  }

  self.frame = window.bounds;
  [window insertSubview:self atIndex:0];
  [self setNeedsLayout];
}

- (void)layoutSubviews
{
  [super layoutSubviews];

  UIWindow *window = self.window;
  if (!window || CGRectIsEmpty(window.bounds) || CGSizeEqualToSize(_lastSize, window.bounds.size)) {
    return;
  }

  _lastSize = window.bounds.size;
  [_controller sendEvent:@"KeyboardController::windowDidResize"
                    body:@{@"width" : @(_lastSize.width), @"height" : @(_lastSize.height)}];
}

- (void)invalidate
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [self removeFromSuperview];
}

@end

#ifdef RCT_NEW_ARCH_ENABLED
@interface KeyboardController () <NativeKeyboardControllerSpec>
@end
#endif

@implementation KeyboardController {
  bool hasListeners;
  RNKCWindowSizeObserver *_windowSizeObserver;
}

static KeyboardController *shared = nil;

RCT_EXPORT_MODULE()

- (instancetype)init
{
  self = [super init];
  shared = self;

  return self;
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (NSDictionary *)constantsToExport
{
  return @{
    @"keyboardBorderRadius" : @([KeyboardExtenderContainerView keyboardBorderRadius]),
  };
}

- (NSDictionary *)getConstants
{
  return [self constantsToExport];
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)setDefaultMode
#else
RCT_EXPORT_METHOD(setDefaultMode)
#endif
{
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)setInputMode:(double)mode
#else
RCT_EXPORT_METHOD(setInputMode : (nonnull NSNumber *)mode)
#endif
{
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)preload
#else
RCT_EXPORT_METHOD(preload)
#endif
{
  [UIResponder preloadKeyboardIfNeeded];
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)setTranslucent:(BOOL)translucent
#else
RCT_EXPORT_METHOD(setTranslucent : (BOOL)translucent)
#endif
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [KeyboardControllerModuleImpl setTranslucent:translucent];
  });
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)dismiss:(BOOL)keepFocus animated:(BOOL)animated
#else
RCT_EXPORT_METHOD(dismiss : (BOOL)keepFocus animated : (BOOL)animated)
#endif
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [KeyboardControllerModuleImpl dismiss:keepFocus animated:animated];
  });
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)setFocusTo:(NSString *)direction
#else
RCT_EXPORT_METHOD(setFocusTo : (nonnull NSString *)direction)
#endif
{
  [ViewHierarchyNavigator setFocusToDirection:direction];
}

#ifdef RCT_NEW_ARCH_ENABLED
- (void)viewPositionInWindow:(double)viewTag
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
#else
RCT_EXPORT_METHOD(viewPositionInWindow
                  : (nonnull NSNumber *)viewTag resolve
                  : (RCTPromiseResolveBlock)resolve reject
                  : (RCTPromiseRejectBlock)reject)
#endif
{
  dispatch_block_t measure = ^{
    UIView *view = nil;
#ifdef RCT_NEW_ARCH_ENABLED
    NSInteger tag = (NSInteger)viewTag;
    view = [UIApplication.sharedApplication.activeWindow viewWithTag:tag];
#else
    view = [self.bridge.uiManager viewForReactTag:viewTag];
#endif
    if (!view || !view.superview) {
      reject(@"E_VIEW_NOT_FOUND", @"Could not find view for tag", nil);
      return;
    }
    CGRect frame = [view.superview convertRect:view.frame toView:nil];
    resolve(@{
      @"x" : @(frame.origin.x),
      @"y" : @(frame.origin.y),
      @"width" : @(frame.size.width),
      @"height" : @(frame.size.height),
    });
  };
  dispatch_async(dispatch_get_main_queue(), ^{
#ifdef RCT_NEW_ARCH_ENABLED
    // Layout events can precede Fabric mounting. Allow a display interval before the only lookup.
    dispatch_after(
        dispatch_time(DISPATCH_TIME_NOW, (int64_t)(UIUtils.nextFrame * NSEC_PER_SEC)),
        dispatch_get_main_queue(),
        measure);
#else
    measure();
#endif
  });
}

+ (KeyboardController *)shared
{
  return shared;
}

- (void)startObserving
{
  hasListeners = YES;
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_windowSizeObserver = [[RNKCWindowSizeObserver alloc] initWithController:self];
  });
}

- (void)stopObserving
{
  hasListeners = NO;
  dispatch_async(dispatch_get_main_queue(), ^{
    [self->_windowSizeObserver invalidate];
    self->_windowSizeObserver = nil;
  });
}

- (void)sendEvent:(NSString *)name body:(id)body
{
  if (hasListeners) {
    [self sendEventWithName:name body:body];
  }
}

- (void)keepShadowNodesInSync:(NSNumber *)reactTag
{
  [self sendEvent:@"onUserDrivenAnimationEnded" body:@{@"tags" : @[ reactTag ]}];
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[
    // keyboard
    @"KeyboardController::keyboardWillShow",
    @"KeyboardController::keyboardDidShow",
    @"KeyboardController::keyboardWillHide",
    @"KeyboardController::keyboardDidHide",
    // focused input
    @"KeyboardController::focusDidSet",
    @"KeyboardController::layoutDidSynchronize",
    // window dimensions
    @"KeyboardController::windowDidResize",
    // native Animated/Fabric shadow tree synchronization
    @"onUserDrivenAnimationEnded",
  ];
}

// Thanks to this guard, we won't compile this code when we build for the old architecture.
#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeKeyboardControllerSpecJSI>(params);
}
#endif

@end
