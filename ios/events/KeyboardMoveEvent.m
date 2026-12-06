//
//  KeyboardMoveEvent.m
//  KeyboardController
//
//  Created by Kiryl Ziusko on 6.08.22.
//  Copyright © 2022 Facebook. All rights reserved.
//

#import "KeyboardMoveEvent.h"
#import <React/RCTAssert.h>

@implementation KeyboardMoveEvent {
  NSNumber *_progress;
  NSNumber *_height;
  NSNumber *_duration;
  NSNumber *_target;
  NSArray<NSNumber *> *_frames;
  uint16_t _coalescingKey;
}

@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithReactTag:(NSNumber *)reactTag
                           event:(NSString *)event
                          height:(NSNumber *)height
                        progress:(NSNumber *)progress
                        duration:(NSNumber *)duration
                          target:(NSNumber *)target
{
  return [self initWithReactTag:reactTag
                          event:event
                         height:height
                       progress:progress
                       duration:duration
                         target:target
                         frames:nil];
}

- (instancetype)initWithReactTag:(NSNumber *)reactTag
                           event:(NSString *)event
                          height:(NSNumber *)height
                        progress:(NSNumber *)progress
                        duration:(NSNumber *)duration
                          target:(NSNumber *)target
                          frames:(NSArray<NSNumber *> *)frames
{
  RCTAssertParam(reactTag);

  if ((self = [super init])) {
    _eventName = [event copy];
    _viewTag = reactTag;
    _progress = progress;
    _height = height;
    _duration = duration;
    _target = target;
    _frames = frames;
    _coalescingKey = 0;
  }
  return self;
}

RCT_NOT_IMPLEMENTED(-(instancetype)init)

- (uint16_t)coalescingKey
{
  return _coalescingKey;
}

- (NSDictionary *)body
{
  NSMutableDictionary *body = [@{
    @"progress" : _progress,
    @"height" : _height,
    @"duration" : _duration,
    @"target" : _target,
  } mutableCopy];

  if (_frames != nil) {
    body[@"frames"] = _frames;
  }

  return body;
}

- (BOOL)canCoalesce
{
  return NO;
}

- (KeyboardMoveEvent *)coalesceWithEvent:(KeyboardMoveEvent *)newEvent
{
  return newEvent;
}

+ (NSString *)moduleDotMethod
{
  return @"RCTEventEmitter.receiveEvent";
}

- (NSArray *)arguments
{
  return @[ self.viewTag, RCTNormalizeInputEventName(self.eventName), [self body] ];
}

@end
