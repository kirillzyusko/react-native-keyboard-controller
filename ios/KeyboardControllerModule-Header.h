//
//  KeyboardControllerModule-Header.h
//  KeyboardController
//
//  Created by Kiryl Ziusko on 22.04.22.
//  Copyright © 2022 Facebook. All rights reserved.
//

#import <React/RCTEventEmitter.h>
#import <React/RCTSurfacePresenterStub.h>

@interface KeyboardController : RCTEventEmitter
/// Set by React Native when the module is created.
@property (nonatomic, weak) id<RCTSurfacePresenterStub> surfacePresenter;
+ (KeyboardController *)shared;
- (void)sendEvent:(NSString *)name body:(id)body;
- (void)keepShadowNodesInSync:(NSNumber *)reactTag;
@end
