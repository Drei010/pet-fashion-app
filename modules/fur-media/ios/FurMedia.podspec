Pod::Spec.new do |s|
  s.name = 'FurMedia'
  s.version = '1.0.0'
  s.summary = 'Local FurBihis media capture and bounded frame sampling'
  s.author = 'Drei010'
  s.license = 'Proprietary'
  s.homepage = 'https://github.com/Drei010/pet-fashion-app'
  s.source = { :git => s.homepage + '.git' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
