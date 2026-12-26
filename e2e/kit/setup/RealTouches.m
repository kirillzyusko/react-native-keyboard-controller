// Makes Detox gestures behave like gestures of a real finger. It's injected in
// the app together with Detox and does nothing without `-realTouches YES`
// launch argument.

#import <UIKit/UIKit.h>
#import <objc/runtime.h>

@interface UITouch (RealTouches)
- (void)_setEdgeType:(NSInteger)edgeType;
@end

@interface UIEvent (RealTouches)
- (void)_setTimestamp:(NSTimeInterval)timestamp;
@end

static const NSInteger kLeftEdge = 4;
static const NSTimeInterval kFrameDuration = 1.0 / 60;
static const NSTimeInterval kPauseDuration = 0.5;

// The system "swipe back" gesture reacts only to touches that are marked as
// "edge" ones. The hardware does it, but Detox creates touches inside of the app.
static void markEdgeTouch(UITouch *touch)
{
  if (touch.phase == UITouchPhaseBegan && [touch locationInView:nil].x < 1) {
    [touch _setEdgeType:kLeftEdge];
  }
}

// Real touches are sampled regularly, but Detox uses the time of the delivery. So
// after a dropped frame UIKit sees that the finger accelerates, and a cancelled
// swipe may be finished. A pause is kept as is: it's a finger that is held.
static void regulateTimestamp(UIEvent *event, UITouch *touch)
{
  static NSTimeInterval lastTimestamp = 0;

  if (touch.phase == UITouchPhaseMoved && event.timestamp - lastTimestamp < kPauseDuration) {
    [event _setTimestamp:lastTimestamp + kFrameDuration];
  }

  lastTimestamp = event.timestamp;
}

static void observeTouches(void)
{
  SEL selector = @selector(sendEvent:);
  Method method = class_getInstanceMethod(UIApplication.class, selector);
  void (*sendEvent)(id, SEL, UIEvent *) = (void *)method_getImplementation(method);

  method_setImplementation(
      method, imp_implementationWithBlock(^(UIApplication *application, UIEvent *event) {
        for (UITouch *touch in event.allTouches) {
          markEdgeTouch(touch);
          regulateTimestamp(event, touch);
        }

        sendEvent(application, selector, event);
      }));
}

// Detox performs a gesture in a block of the main queue, so other blocks wait for
// the end of the gesture. If the keyboard appears in the meantime (i. e. it's
// restored for the screen under the swiped one), then the app can't draw a frame.
static void unblockMainQueue(void)
{
  SEL selector = NSSelectorFromString(@"enqueueMainQueueIdleBlock:");
  Method method = class_getClassMethod(NSClassFromString(@"DTXSyncManager"), selector);
  void (*enqueue)(id, SEL, dispatch_block_t) = (void *)method_getImplementation(method);

  method_setImplementation(
      method, imp_implementationWithBlock(^(id manager, dispatch_block_t block) {
        enqueue(manager, selector, ^{
          CFRunLoopPerformBlock(CFRunLoopGetMain(), kCFRunLoopCommonModes, block);
          CFRunLoopWakeUp(CFRunLoopGetMain());
        });
      }));
}

__attribute__((constructor)) static void setUp(void)
{
  // Detox is loaded after this library
  dispatch_async(dispatch_get_main_queue(), ^{
    if ([NSUserDefaults.standardUserDefaults boolForKey:@"realTouches"]) {
      observeTouches();
      unblockMainQueue();
    }
  });
}
